/*
 * WI Birds species: Eastern Screech-Owl (EASO), gray or red.
 *
 * Lives in the knot hole in the oak. After dark it peeks out, looks around,
 * leans halfway out, and goes to sit on a branch for a while before slipping
 * back in; other nights it flies in from somewhere else and lets itself in.
 * When the Great Horned Owl is about it stretches up thin and pretends to be
 * a broken branch, or drops out of sight. By day, once in a while, it dozes
 * in the doorway in the sun.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var SPOTS = Y.SPOTS;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick;

	function dark() { var t = Y.timeOfDay(); return t === 'night' || t === 'dusk'; }

	function bigOwl(api) {
		return api.critters().some(function (o) { return o.def.code === 'ghow' && !o.gone; });
	}

	// ------------------------------------------------------------ in the hole

	function peek(c, api) {
		c.push(api.pose('peek', rand(1, 2.5)));
		var n = Math.floor(rand(1, 4));
		for (var i = 0; i < n; i++) {
			var r = Math.random();
			if (r < 0.45) c.push(api.pose('peek_blink', 0.16), api.pose('peek', rand(0.8, 2)));
			else c.push(api.pose('peek_look', rand(0.7, 1.5)), api.faceTo(pick([-1, 1])), api.pose('peek', rand(0.5, 1.4)));
		}
	}

	function duck(c, api, secs) { c.push(api.pose('hole', secs), api.faceTo(pick([-1, 1]))); }

	function doze(c, api) {
		c.push(api.pose('peek_blink', rand(4, 9)), api.pose('peek', rand(0.5, 1.2)), api.pose('peek_blink', rand(3, 6)));
	}

	function atHome(c, api) {
		if (c.leaveSoon) { api.leave(c); return; }
		if (c.visits-- <= 0) { c.leaveSoon = true; duck(c, api, 0.5); return; }
		if (bigOwl(api)) {
			// not coming out, but it can't help checking
			duck(c, api, rand(2, 4));
			c.push(api.pose('peek', rand(0.8, 1.8)), api.pose('peek_look', rand(0.5, 1)), api.pose('peek', rand(0.3, 1)));
			return;
		}
		if (!dark()) { doze(c, api); return; }
		var r = Math.random();
		if (r < 0.55) peek(c, api);
		else if (r < 0.7) duck(c, api, rand(1.5, 4));
		else {
			c.push(api.pose('peek', rand(0.4, 0.8)), api.pose('half_out', rand(1, 2)));
			var spots = branches(api);
			if (spots.length && chance(0.75)) c.push(api.fly(pick(spots)), api.faceTo(1));
			else c.push(api.pose('peek', rand(0.5, 1)));
		}
	}

	// ----------------------------------------------------------- on a branch

	function branches(api) {
		return api.freeSpots(function (s) { return s.kind === 'branch' && !s.roof && Y.sceneOf(s.x) === 0; });
	}

	function sit(c, api) {
		if (bigOwl(api)) { c.push(api.pose('freeze', rand(2.5, 5))); return; }
		var r = Math.random();
		if (r < 0.3) c.push(api.pose('perch', rand(1, 2.5)), api.pose('blink', 0.18), api.pose('perch', rand(0.5, 1.5)));
		else if (r < 0.65) c.push(api.pose('look_l', rand(0.6, 1.3)), api.pose('look_r', rand(0.6, 1.3)), api.pose('perch', rand(0.5, 1)));
		else if (r < 0.8) c.push(api.pose('sleepy', rand(1.2, 2.5)), api.pose('blink', 0.18), api.pose('perch', 0.5));
		else c.push(api.faceTo(pick([-1, 1])), api.pose('side', rand(1, 2)), api.pose('side_blink', 0.18), api.pose('side', rand(0.5, 1.2)), api.faceTo(1));
	}

	function goHome(c, api) {
		c.push(api.fly('knot'), api.pose('enter', 0.45), api.pose('hole', rand(1, 2.5)));
	}

	function decide(c, api) {
		if (!c.landed) {
			c.landed = true;
			c.sits = Math.floor(rand(2, 5));
			var spots = branches(api);
			// already at home, or flying in
			if (!api.isTaken('knot') && (!dark() || bigOwl(api) || !spots.length || chance(0.6))) {
				api.claim(c, 'knot');
				c.x = SPOTS.knot.x;
				c.y = SPOTS.knot.y;
				c.push(api.pose('hole', 0.6));
			} else if (spots.length) c.push(api.fly(pick(spots)), api.faceTo(1));
			else api.leave(c);
			return;
		}
		if (c.spot === 'knot') {
			c.sits = Math.floor(rand(2, 5));
			atHome(c, api);
			return;
		}
		if (c.sits-- > 0 && dark()) { sit(c, api); return; }
		if (!api.isTaken('knot')) goHome(c, api);
		else api.leave(c);
	}

	// From the hole it just drops out of sight; from a branch it flies off.
	function away(c, api) {
		if (c.spot === 'knot') c.push(api.pose('hole', 0.4), api.call(api.gone));
		else c.push(api.fly(null, Y.camera() - 25, rand(-20, 30)), api.call(api.gone));
	}

	WIB.addSpecies({
		code: 'easo',
		name: 'Eastern Screech-Owl',
		url: 'https://www.inaturalist.org/taxa/19765-Megascops-asio',
		sheet: 'easo.png',
		w: 36, h: 28,
		thumb: 'perch',
		sexes: ['gray', 'red'], // color morphs, not sexes
		fearless: true,
		frames: ['perch', 'blink', 'sleepy', 'look_l', 'look_r', 'freeze', 'side', 'side_blink', 'up', 'down', 'glide', 'land',
			'enter', 'peek', 'peek_blink', 'peek_look', 'half_out', 'hole'],
		// the feet when perched; the middle of the knot hole for the frames in it
		anchor: {
			perch: [18, 25], blink: [18, 25], sleepy: [18, 25], look_l: [18, 25], look_r: [18, 25], freeze: [18, 25],
			side: [19, 25], side_blink: [19, 25], up: [18, 22], down: [18, 8], glide: [18, 22], land: [28, 25],
			enter: [18, 14], peek: [18, 14], peek_blink: [18, 14], peek_look: [18, 14], half_out: [18, 14], hole: [18, 14]
		},
		kit: 'flier',
		leave: away,
		flight: {
			frames: ['up', 'up', 'glide', 'down', 'down', 'glide'],
			glide: 'land',
			speed: 80,
			landFrame: function (kind) { return kind === 'knot' ? 'enter' : 'perch'; }
		},
		when: { times: ['dusk', 'night', 'dawn', 'day'], byTime: { dusk: 0.8, night: 1.2, dawn: 0.3, day: 0.12 }, max: 1 },
		init: function (c) {
			c.frame = 'glide';
			c.landed = false;
			c.visits = Math.floor(rand(4, 9));
			// out of the left when it flies in: the hole's branch side
			c.x = -20;
			c.y = rand(-10, 30);
		},
		decide: decide,
		still: function (api, make) {
			if (!dark()) return [];
			var a = make();
			a.x = SPOTS.knot.x; a.y = SPOTS.knot.y; a.frame = 'peek'; a.face = 1;
			return [a];
		}
	});
})();
