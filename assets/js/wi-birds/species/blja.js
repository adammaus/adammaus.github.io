/*
 * WI Birds species: Blue Jay (BLJA).
 *
 * Year-round, loud and bossy. Looks things over from the oak with its
 * crest up, then barges onto the tray: the small birds there scatter. It
 * pecks up seed after seed and gulps them into its throat (you can see the
 * bulge), then flies off to bury them in the lawn for later. Now and then
 * it does its Red-shouldered Hawk imitation, and the whole yard freezes.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var SPOTS = Y.SPOTS;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick;

	var CACHE_X = [Y.BATH_X + 30, Y.W - 40]; // open lawn for burying seeds

	function alert(c, api) {
		c.push(api.pose('crest_up', rand(0.5, 1.1)), api.pose('look', rand(0.4, 0.9)), api.pose('crest_up', rand(0.3, 0.7)));
		if (chance(0.5)) c.push(api.pose('front', rand(0.5, 1)), api.pose('blink', 0.12), api.pose('front', rand(0.3, 0.7)));
		c.push(api.pose('crest_down', rand(0.3, 0.6)), api.pose('perch', 0.3));
	}

	// The hawk call: "kee-yer!" Everyone else holds still for a moment.
	function hawkCall(c, api) {
		c.push(api.pose('crest_up', 0.4), api.call(function (b) {
			b.calling = true;
			api.critters().forEach(function (o) {
				if (o.def === b.def || o.def.fearless || o.leaving || o.mob || o.battle || o.chase) return;
				// only birds that are perched or on the ground, not ones in the air
				var at = o.spot && SPOTS[o.spot];
				if (at ? Math.abs(o.x - at.x) < 8 && Math.abs(o.y - at.y) < 2 : o.y === Y.GROUND) o.frozen = rand(1.6, 2.6);
			});
		}), api.pose('call', 0.5), api.pose('crest_up', 0.2), api.pose('call', 0.6),
			api.call(function (b) { b.calling = false; }), api.pose('crest_up', 0.8), api.pose('perch', 0.3));
	}

	// Barge in: the small birds on the tray scatter.
	function bully(api) {
		return api.call(function (b) {
			api.critters().forEach(function (o) {
				if (o === b || o.def === b.def || !o.spot) return;
				if (SPOTS[o.spot].group === 'feeder') api.scare(o);
			});
		});
	}

	function goTray(c, api) {
		var trays = api.freeSpots('tray');
		if (!trays.length) return false;
		c.push(api.fly(pick(trays)), bully(api), api.pose('crest_up', rand(0.3, 0.6)), api.pose('perch', 0.2));
		var seeds = Math.floor(rand(3, 7));
		for (var i = 0; i < seeds; i++) {
			c.push(api.pose('peck', rand(0.12, 0.2)), api.pose('gulp', rand(0.18, 0.3)));
			if (chance(0.3)) c.push(api.pose('perch', rand(0.2, 0.5)));
		}
		c.push(api.pose('bulge', rand(0.6, 1.1)), api.pose('look', 0.4), api.pose('bulge', 0.4));
		c.seeds = true;
		return true;
	}

	// Push the seeds into the ground one by one, a hop apart.
	function cache(c, api) {
		var x = rand(CACHE_X[0], CACHE_X[1]);
		c.push(api.fly(null, x, Y.GROUND), api.pose('perch', 0.3), api.pose('look', 0.4));
		var n = Math.floor(rand(1, 4));
		for (var i = 0; i < n; i++) {
			c.push(api.hop(pick([-8, -6, 6, 8])), api.pose('peck', 0.2), api.pose('perch', 0.1), api.pose('peck', 0.2),
				api.pose('perch', rand(0.2, 0.4)));
		}
		c.push(api.pose('crest_up', 0.4), api.pose('perch', 0.2));
		c.seeds = false;
	}

	function goBranch(c, api) {
		var spots = api.freeSpots(Y.onTree);
		if (!spots.length) return false;
		c.push(api.fly(pick(spots)), api.faceTo(-1));
		return true;
	}

	function decide(c, api) {
		var kind = c.spot ? SPOTS[c.spot].kind : null;
		if (kind === 'tray') { cache(c, api); return; }
		if (kind === 'branch') {
			alert(c, api);
			if (!c.called && chance(0.12)) { c.called = true; hawkCall(c, api); return; }
			c.visits--;
			if (c.visits > 0 && goTray(c, api)) return;
			api.leave(c);
			return;
		}
		if (c.arrived && c.visits <= 0) { api.leave(c); return; }
		c.arrived = true;
		// just in, or back from caching: look things over first, or straight to the food
		if (kind !== 'snowman' && api.goSnowman(c, 0.25)) return;
		if (chance(0.6) && goBranch(c, api)) return;
		if (goTray(c, api)) { c.visits--; return; }
		if (goBranch(c, api)) return;
		api.leave(c);
	}

	// "kee-yer": a short burst of lines off the bill
	function drawCall(ctx, c, box) {
		var x = c.face > 0 ? box.x + 41 : box.x + 2, y = box.y + 14, d = c.face;
		var flick = Math.floor(c.t * 10) % 2;
		ctx.fillStyle = '#ffffff';
		ctx.fillRect(x + d * (1 + flick), y - 3, 1, 1);
		ctx.fillRect(x + d * 2, y - 4 - flick, 1, 1);
		ctx.fillRect(x + d * (2 + flick), y, 2, 1);
		ctx.fillRect(x + d * 1, y + 3, 1, 1);
		ctx.fillRect(x + d * 2, y + 4 + flick, 1, 1);
	}

	// where a party hat (hats.js) sits, for the New Year's party (events/party.js)
	var BRIM = {
		front: [19, 4], blink: [19, 4], perch: [25, 6], crest_up: [24, 3], crest_down: [26, 6], look: [26, 5], call: [27, 5],
		hop_crouch: [24, 8], hop_air: [25, 5],
		up: [28, 10], down: [27, 8], glide: [28, 10], land: [28, 4]
	};

	WIB.addSpecies({
		code: 'blja',
		name: 'Blue Jay',
		url: 'https://www.inaturalist.org/taxa/8229-Cyanocitta-cristata',
		sheet: 'blja.png',
		w: 44, h: 30,
		frames: ['front', 'blink', 'crest_up', 'crest_down', 'perch', 'look', 'hop_crouch', 'hop_air', 'peck',
			'gulp', 'bulge', 'call', 'up', 'down', 'glide', 'land'],
		anchor: {
			front: [22, 29], blink: [22, 29], crest_up: [23, 29], crest_down: [23, 29], perch: [23, 29],
			look: [23, 29], hop_crouch: [22, 29], hop_air: [22, 29], peck: [20, 29], gulp: [23, 29],
			bulge: [23, 29], call: [22, 29], up: [25, 24], down: [25, 24], glide: [25, 24], land: [27, 24]
		},
		brim: BRIM,
		kit: 'flier',
		flight: {
			frames: ['up', 'down'],
			glide: 'land', // wings flared on the way in
			speed: 115,
			landFrame: function () { return 'perch'; }
		},
		// year-round, dawn to dusk
		when: { times: ['dawn', 'day', 'dusk'], weight: 0.9, max: 3 },
		init: function (c) {
			c.frame = 'up';
			c.visits = Math.floor(rand(1, 4));
		},
		onFlush: function (c) { c.calling = false; },
		decide: decide,
		drawExtra: function (ctx, c, box) { if (c.calling && c.frame === 'call') drawCall(ctx, c, box); },
		still: function (api, make) {
			var a = make();
			a.x = SPOTS.tray1.x; a.y = SPOTS.tray1.y; a.frame = 'crest_up'; a.face = -1;
			return [a];
		}
	});
})();
