/*
 * WI Birds species: the two small owls that use the hollow in the oak.
 *
 *   EASO  Eastern Screech-Owl, gray or red: all year.
 *   NSWO  Northern Saw-whet Owl: a tiny visitor, fall through spring.
 *
 * After dark one peeks out of the hollow, looks around, leans halfway out,
 * and goes to sit on a branch for a while before slipping back in; other
 * nights it flies in from somewhere else and lets itself in. When a bigger
 * owl is about it stretches up thin and pretends to be a broken branch, or
 * drops out of sight. By day, once in a while, it dozes in the doorway.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var SPOTS = Y.SPOTS;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick;

	function dark() { var t = Y.timeOfDay(); return t === 'night' || t === 'dusk'; }

	function biggerOwl(c, api) {
		return api.critters().some(function (o) { return c.def.fears.indexOf(o.def.code) >= 0 && !o.gone; });
	}

	// ------------------------------------------------------------ in the hole

	// The hollow, in rows of pixels: an owl moving up or down inside it only
	// shows in there.
	var HOLE = [6, 8, 12, 14, 14, 16, 16, 16, 16, 16, 14, 14, 12, 8, 6].map(function (w, i) {
		return [SPOTS.knot.x - w / 2, SPOTS.knot.y - 7 + i, w, 1];
	});
	var DEEP = 15; // this far down it's out of sight

	function slide(frame, from, to, secs) {
		return {
			start: function (c) { c.within = HOLE; c.hidden = false; },
			run: function (c, t) {
				var p = Math.min(1, t / secs);
				c.frame = frame;
				c.hopY = Math.round(from + (to - from) * Y.ease(p));
				if (p < 1) return false;
				c.hopY = 0;
				c.within = null;
				c.hidden = to === DEEP;
				return true;
			}
		};
	}
	function rise(c) { c.push(slide('peek', DEEP, 0, 0.45)); }
	function sink(c, frame) { c.push(slide(frame || 'peek', 0, DEEP, 0.4)); }

	function peek(c, api) {
		c.push(api.pose('peek', rand(1, 2.5)));
		var n = Math.floor(rand(1, 4));
		for (var i = 0; i < n; i++) {
			var r = Math.random();
			if (r < 0.45) c.push(api.pose('peek_blink', 0.16), api.pose('peek', rand(0.8, 2)));
			else c.push(api.pose('peek_look', rand(0.7, 1.5)), api.faceTo(pick([-1, 1])), api.pose('peek', rand(0.5, 1.4)));
		}
	}

	function duck(c, api, secs) {
		sink(c);
		c.push(api.wait(secs), api.faceTo(pick([-1, 1])));
		rise(c);
	}

	function doze(c, api) {
		c.push(api.pose('peek_blink', rand(4, 9)), api.pose('peek', rand(0.5, 1.2)), api.pose('peek_blink', rand(3, 6)));
	}

	function atHome(c, api) {
		if (c.hidden) { rise(c); return; }
		if (c.visits-- <= 0) { api.leave(c); return; }
		if (biggerOwl(c, api)) {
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
			var spots = branches(c, api);
			if (spots.length && chance(0.75)) c.push(api.fly(pick(spots)), api.faceTo(1));
			else c.push(api.pose('peek', rand(0.5, 1)));
		}
	}

	// ----------------------------------------------------------- on a branch

	// in the scene on screen: the limb over the pond is part of the same oak
	function branches(c, api) {
		return api.freeSpots(function (s) { return Y.onTree(s) && api.apart(c, s) && Y.sceneOf(s.x) === Y.view.scene; });
	}

	function sit(c, api) {
		if (biggerOwl(c, api)) { c.push(api.pose('freeze', rand(2.5, 5))); return; }
		if (c.def.frames.indexOf('head_bob') >= 0 && chance(0.4)) {
			// the saw-whet's extras: judging a distance, or fluffed up against the cold
			if (Y.isWinter() && chance(0.4)) c.push(api.pose('puff', rand(1.5, 3)), api.pose('perch', 0.4));
			else if (chance(0.5)) {
				for (var i = 0; i < 3; i++) c.push(api.pose('head_bob', 0.28), api.pose('perch', 0.24));
			} else c.push(api.faceTo(pick([-1, 1])), api.pose('side', rand(0.6, 1.2)), api.pose('side_look', rand(1, 2)), api.pose('side', 0.4), api.faceTo(1));
			return;
		}
		var r = Math.random();
		if (r < 0.3) c.push(api.pose('perch', rand(1, 2.5)), api.pose('blink', 0.18), api.pose('perch', rand(0.5, 1.5)));
		else if (r < 0.65) c.push(api.pose('look_l', rand(0.6, 1.3)), api.pose('look_r', rand(0.6, 1.3)), api.pose('perch', rand(0.5, 1)));
		else if (r < 0.8) c.push(api.pose('sleepy', rand(1.2, 2.5)), api.pose('blink', 0.18), api.pose('perch', 0.5));
		else c.push(api.faceTo(pick([-1, 1])), api.pose('side', rand(1, 2)), api.pose('side_blink', 0.18), api.pose('side', rand(0.5, 1.2)), api.faceTo(1));
	}

	// It lands on the rim, turns its back and climbs down inside.
	function goHome(c, api) {
		c.push(api.fly('knot', SPOTS.knot.x + 7, SPOTS.knot.y + 8), api.pose('land', 0.12), api.call(function (b) {
			b.x = SPOTS.knot.x;
			b.y = SPOTS.knot.y;
		}), api.pose('enter', 0.3));
		sink(c, 'enter');
		c.push(api.wait(rand(1, 2.5)));
	}

	function decide(c, api) {
		if (!c.landed) {
			c.landed = true;
			c.sits = Math.floor(rand(2, 5));
			var spots = branches(c, api);
			// already at home, or flying in
			if (!api.isTaken('knot') && (!dark() || !spots.length || (Y.view.scene === 0 && (biggerOwl(c, api) || chance(0.6))))) {
				api.claim(c, 'knot');
				c.x = SPOTS.knot.x;
				c.y = SPOTS.knot.y;
				c.hidden = true;
				c.push(api.wait(0.6));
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
		if (c.spot === 'knot') {
			if (!c.hidden) sink(c);
			c.push(api.call(api.gone));
		}
		else c.push(api.fly(null, Y.camera() - 25, rand(-20, 30)), api.call(api.gone));
	}

	// Both work the same way; o fills in what differs.
	function add(o) {
		var def = {
			sheet: o.code + '.png',
			w: 36, h: 28,
			thumb: 'perch',
			fearless: true,
			kit: 'flier',
			owl: true,
			get haunts() { return dark() ? null : 0; }, // by day it's in the hollow
			leave: away,
			flight: {
				frames: o.flap,
				glide: 'land',
				speed: 80,
				landFrame: function (kind) { return kind === 'knot' ? 'land' : 'perch'; }
			},
			init: function (c) {
				c.frame = 'glide';
				c.landed = false;
				c.visits = Math.floor(rand(4, 9));
				// from the side of the oak that its branches are on
				c.x = Y.view.scene === 0 ? -20 : Y.WW + 20;
				c.y = rand(-10, 30);
			},
			decide: decide
		};
		Object.keys(o).forEach(function (k) { def[k] = o[k]; });
		// the middle of the knot hole for the frames in it
		['enter', 'peek', 'peek_blink', 'peek_look', 'half_out', 'hole'].forEach(function (f) { def.anchor[f] = [18, 14]; });
		WIB.addSpecies(def);
	}

	add({
		code: 'easo',
		name: 'Eastern Screech-Owl',
		url: 'https://www.inaturalist.org/taxa/19765-Megascops-asio',
		sexes: ['gray', 'red'], // color morphs, not sexes
		frames: ['perch', 'blink', 'sleepy', 'look_l', 'look_r', 'freeze', 'side', 'side_blink', 'up', 'down', 'glide', 'land',
			'enter', 'peek', 'peek_blink', 'peek_look', 'half_out', 'hole'],
		anchor: { // the feet when perched
			perch: [18, 25], blink: [18, 25], sleepy: [18, 25], look_l: [18, 25], look_r: [18, 25], freeze: [18, 25],
			side: [19, 25], side_blink: [19, 25], up: [18, 22], down: [18, 8], glide: [18, 22], land: [28, 25]
		},
		flap: ['up', 'up', 'glide', 'down', 'down', 'glide'],
		fears: ['ghow'],
		when: { times: ['dusk', 'night', 'dawn', 'day'], byTime: { dusk: 0.8, night: 1.2, dawn: 0.3, day: 0.12 }, max: 1 },
		still: function (api, make) {
			if (!dark()) return [];
			// in summer, with no saw-whet about, it has the pond's limb to itself
			var a = make(), out = Y.season() === 'summer', spot = out ? SPOTS.limb2 : SPOTS.knot;
			a.x = spot.x; a.y = spot.y; a.frame = out ? 'perch' : 'peek'; a.face = 1;
			return [a];
		}
	});

	add({
		code: 'nswo',
		name: 'Northern Saw-whet Owl',
		url: 'https://www.inaturalist.org/taxa/20356-Aegolius-acadicus',
		frames: ['perch', 'blink', 'sleepy', 'look_l', 'look_r', 'head_bob', 'puff', 'freeze', 'side', 'side_blink', 'side_look',
			'up', 'mid', 'down', 'glide', 'land', 'enter', 'peek', 'peek_blink', 'peek_look', 'half_out', 'hole'],
		anchor: {
			perch: [18, 25], blink: [18, 25], sleepy: [18, 25], look_l: [18, 25], look_r: [18, 25], head_bob: [18, 25], puff: [18, 25], freeze: [18, 25],
			side: [20, 25], side_blink: [20, 25], side_look: [20, 25], up: [18, 22], mid: [18, 9], down: [18, 6], glide: [18, 22], land: [30, 23]
		},
		flap: ['up', 'mid', 'down', 'mid'],
		fears: ['ghow', 'easo'], // a screech-owl is a danger to this one too
		when: { seasons: ['fall', 'winter', 'spring'], times: ['dusk', 'night', 'dawn', 'day'], byTime: { dusk: 0.6, night: 0.9, dawn: 0.2, day: 0.08 }, max: 1 },
		still: function (api, make) {
			if (!dark()) return [];
			var a = make();
			a.x = SPOTS.limb2.x; a.y = SPOTS.limb2.y; a.frame = 'perch'; a.face = 1;
			return [a];
		}
	});
})();
