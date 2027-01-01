/*
 * WI Birds species: three more sparrows that work the ground under the feeder.
 *
 *   ATSP  American Tree Sparrow: winter, in little groups with the juncos.
 *   FOSP  Fox Sparrow: spring and fall, on its own, kicking leaves back with
 *         both feet at once.
 *   WCSP  White-crowned Sparrow: spring and fall, often with juncos and
 *         white-throats, and sings from a branch. Brown-striped young birds
 *         come through in fall.
 *
 * They share one way of foraging: hop, scratch, peck, look up.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick;

	var FEED_X; // ground the bird being decided for feeds on; set at the top of decide
	var LITTER = {
		winter: ['#e9eef7', '#cfd9ea', '#8a6a44'], fall: ['#c8762c', '#a8502a', '#d9a03c', '#8a6a44'],
		spring: ['#8a6a44', '#6e5a3a', '#a68a5c'], summer: ['#8a6a44', '#6e5a3a', '#a68a5c']
	};

	function clampX(x) { return Math.max(FEED_X[0], Math.min(FEED_X[1], x)); }

	// Bits thrown out behind the feet.
	function litter(api, n, power) {
		return api.call(function (c) {
			for (var i = 0; i < n; i++) {
				api.particle({
					x: c.x - c.face * rand(3, 9), y: Y.GROUND - 1, vx: -c.face * rand(10, 30) * power, vy: rand(-28, -12) * power,
					w: power > 1 ? 2 : 1, color: pick(LITTER[Y.season()]), floor: Y.GROUND - 1, life: rand(0.3, 0.6) * power
				});
			}
		});
	}

	function scratch(c, api) {
		if (c.def.kicks) {
			// the Fox Sparrow's big one: both feet back at once, two or three times
			var n = Math.floor(rand(2, 4));
			for (var i = 0; i < n; i++) c.push(api.pose('kick_a', 0.16), api.pose('kick_b', 0.14), litter(api, 5, 1.4));
			c.push(api.pose('kick_a', 0.14), api.pose('perch', rand(0.2, 0.4)));
			return;
		}
		c.push(api.pose('scratch', 0.13), litter(api, 3, 1), api.pose('perch', 0.06), api.pose('scratch', 0.13), litter(api, 3, 1),
			api.pose('perch', rand(0.15, 0.3)));
	}

	function peckAround(c, api) {
		var n = Math.floor(rand(1, 5));
		for (var i = 0; i < n; i++) c.push(api.pose('peck', 0.14), api.pose('perch', rand(0.12, 0.35)));
	}

	function lookUp(c, api) {
		var idle = Y.isWinter() && chance(0.6) ? 'puff' : 'front';
		if (chance(0.4)) c.push(api.pose('perch', rand(0.4, 1)), api.pose('perch_blink', 0.12), api.pose('perch', rand(0.3, 0.7)));
		else {
			c.push(api.pose(idle, rand(0.6, 1.4)));
			if (idle === 'front') c.push(api.pose('blink', 0.12), api.pose('front', rand(0.3, 0.8)));
		}
	}

	function forage(c, api, x) {
		var rounds = Math.floor(rand(3, 7));
		for (var i = 0; i < rounds; i++) {
			var r = Math.random();
			if (r < (c.def.kicks ? 0.5 : 0.35)) {
				scratch(c, api);
				peckAround(c, api);
			} else if (r < 0.82) {
				var hops = Math.floor(rand(1, 4)), dir = pick([-1, 1]);
				for (var h = 0; h < hops; h++) {
					var dx = dir * Math.floor(rand(5, 9));
					if (clampX(x + dx) !== x + dx) { dir = -dir; dx = -dx; }
					x += dx;
					c.push(api.hop(dx));
				}
				peckAround(c, api);
			} else lookUp(c, api);
		}
	}

	// Sparrows like company: land near one that's already down there.
	function nearOthers(c, api) {
		var down = api.critters().filter(function (b) {
			return b !== c && c.def.joins.indexOf(b.def.code) >= 0 && !b.leaving && !b.spot && b.y === Y.GROUND && Y.sceneOf(b.x) === Y.sceneOf(FEED_X[0]);
		});
		return down.length ? pick(down).x + pick([-1, 1]) * rand(16, 28) : null;
	}

	function bringFriends(c, api) {
		var n = Math.floor(rand(0, c.def.flock));
		for (var i = 0; i < n && api.countOf(c.def) < api.maxOf(c.def) && !api.full(); i++) {
			var f = api.spawn(c.def);
			f.groundX = c.groundX + (i % 2 ? 1 : -1) * rand(18, 30);
			f.x = c.x - rand(8, 30);
			f.y = c.y + rand(-10, 10);
		}
	}

	// A clear whistle, then a buzzy tumble of notes.
	function sing(c, api) {
		var songs = Math.floor(rand(1, 4));
		c.push(api.pose('perch', rand(0.4, 0.9)));
		for (var i = 0; i < songs; i++) {
			c.push(api.call(function (b) { b.song = 1; }), api.pose('sing', 0.6), api.pose('perch', 0.08));
			for (var k = 0; k < 4; k++) c.push(api.call(function (b) { b.song = 2; }), api.pose('sing', 0.16), api.pose('perch', 0.05));
			c.push(api.call(function (b) { b.song = 0; }), api.pose('perch', rand(1.2, 2.5)), api.pose('perch_blink', 0.12), api.pose('perch', 0.3));
		}
	}

	function drawSong(ctx, c, box) {
		if (!c.song || c.frame !== 'sing') return;
		var x = c.face > 0 ? box.x + 31 : box.x, y = box.y + 2;
		ctx.fillStyle = '#ffffff';
		if (c.song === 1) { ctx.fillRect(c.face > 0 ? x : x - 3, y, 4, 1); return; }
		for (var i = 0; i < 3; i++) ctx.fillRect(x + c.face * (1 + i * 3), y - (i % 2), 1, 2);
	}

	function toGround(c, api, x) {
		c.push(api.fly(null, x, Y.GROUND), api.pose('perch', rand(0.2, 0.5)));
		forage(c, api, x);
	}

	function decide(c, api) {
		FEED_X = Y.feedRange(c);
		if (!c.landed) {
			c.landed = true;
			if (c.groundX == null) {
				c.groundX = nearOthers(c, api);
				if (c.groundX == null) c.groundX = rand(FEED_X[0] + 20, FEED_X[1] - 20);
				bringFriends(c, api);
			}
			toGround(c, api, clampX(c.groundX));
			return;
		}
		if (c.spot && !c.perched) {
			c.perched = true;
			c.face = -1;
			if (c.def.frames.indexOf('sing') >= 0 && !Y.isWinter()) sing(c, api);
			else { lookUp(c, api); lookUp(c, api); }
			return;
		}
		if (--c.visits <= 0) { api.leave(c); return; }
		if (c.spot) {
			c.perched = false;
			toGround(c, api, rand(FEED_X[0], FEED_X[1]));
			return;
		}
		if (api.goSnowman(c, 0.2)) return;
		if (chance(c.def.frames.indexOf('sing') >= 0 ? 0.3 : 0.12)) {
			var branches = api.freeSpots(function (s) { return Y.onTree(s) || s.kind === 'brush'; });
			if (branches.length) { c.push(api.fly(pick(branches))); return; }
		}
		forage(c, api, c.x);
	}

	// Everything the three have in common; o fills in the rest.
	function add(o) {
		var anchor = {};
		o.frames.forEach(function (f) {
			anchor[f] = f === 'down' ? [16, 12] : f === 'up' || f === 'glide' || f === 'tuck' ? [16, 24] : [16, 28];
		});
		var def = {
			sheet: o.code + '.png',
			w: 32, h: 28,
			anchor: anchor,
			thumb: 'perch',
			kit: 'flier',
			flight: {
				frames: ['up', 'down'],
				tucked: 'tuck',
				undulate: { period: 0.5, flap: 0.6, amp: 2 },
				glide: 'glide',
				flareToGround: true,
				landFrame: function () { return 'perch'; }
			},
			init: function (c) {
				c.frame = 'up';
				c.landed = false;
				c.perched = false;
				c.groundX = null;
				c.song = 0;
				c.visits = Math.floor(rand(2, 5));
				if (o.dress) o.dress(c);
			},
			onFlush: function (c) { c.song = 0; },
			decide: decide,
			drawExtra: drawSong,
			still: function (api, make) {
				var a = make();
				a.x = o.stillX; a.y = Y.GROUND; a.frame = 'perch'; a.face = 1;
				return [a];
			}
		};
		Object.keys(o).forEach(function (k) { def[k] = o[k]; });
		WIB.addSpecies(def);
	}

	var DAYLIGHT = ['dawn', 'day', 'dusk'];

	// where a party hat (hats.js) sits, for the New Year's party (events/party.js)
	var BRIM = {
		front: [13, 8], puff: [13, 9], perch: [20, 10], scratch: [20, 10], hop_crouch: [20, 12], hop_air: [20, 6],
		up: [21, 17], down: [22, 7], glide: [21, 17], tuck: [21, 17], blink: [13, 8], perch_blink: [20, 10]
	};

	add({
		code: 'atsp',
		name: 'American Tree Sparrow',
		url: 'https://www.inaturalist.org/taxa/474210-Spizelloides-arborea',
		frames: ['front', 'blink', 'puff', 'perch', 'perch_blink', 'peck', 'scratch', 'hop_crouch', 'hop_air', 'up', 'down', 'glide', 'tuck'],
		when: { seasons: ['winter'], times: DAYLIGHT, weight: 1, max: 3 },
		brim: BRIM, joins: ['deju', 'atsp'], flock: 3, stillX: Y.OX + 60
	});

	add({
		code: 'fosp',
		name: 'Fox Sparrow',
		url: 'https://www.inaturalist.org/taxa/9156-Passerella-iliaca',
		frames: ['front', 'blink', 'puff', 'perch', 'perch_blink', 'peck', 'kick_a', 'kick_b', 'hop_crouch', 'hop_air', 'up', 'down', 'glide', 'tuck'],
		when: { seasons: ['spring', 'fall'], times: DAYLIGHT, weight: 0.6, max: 3 },
		kicks: true, joins: ['deju', 'wtsp', 'wcsp'], flock: 1, stillX: Y.W + 198
	});

	add({
		code: 'wcsp',
		name: 'White-crowned Sparrow',
		url: 'https://www.inaturalist.org/taxa/9176-Zonotrichia-leucophrys',
		sexes: ['adult', 'immature'],
		frames: ['front', 'blink', 'puff', 'perch', 'perch_blink', 'peck', 'sing', 'scratch', 'hop_crouch', 'hop_air', 'up', 'down', 'glide', 'tuck'],
		when: { seasons: ['spring', 'fall'], times: DAYLIGHT, weight: 0.8, max: 3 },
		joins: ['deju', 'wtsp', 'wcsp'], flock: 3, stillX: Y.W + 224,
		dress: function (c) {
			c.row = Y.season() === 'fall' && chance(0.5) ? 1 : 0;
			c.sex = c.def.sexes[c.row];
		}
	});
})();
