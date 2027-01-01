/*
 * WI Birds critter: Eastern Cottontail.
 *
 * All year, at dawn and dusk. Hops in a little at a time, nibbles clover,
 * stops with its ears up, washes its face, and stretches up for a better
 * look. A hawk or any other scare flattens it to the ground for a moment;
 * then it bolts, white tail flashing. In the garden it may live in the brush pile. Leaves its own tracks in the snow.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard, W = Y.W, GROUND = Y.GROUND;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick;

	var LAWN = [[Y.BATH_X + 26, Y.OX + 230], [W + 190, W + 335]]; // in the garden, in behind the plants too

	// squeezing into the brush pile, see api.squeezeIn
	var DOOR = { near: 14, half: 1, in: -24, sniff: 'freeze', stuck: ['hop_a', 'freeze'], crawl: 'hop_a' };

	// gather, spring, land
	function hop(dx) {
		var sx;
		return {
			start: function (c) { sx = c.x; c.face = dx > 0 ? 1 : -1; },
			run: function (c, t) {
				if (t < 0.1) { c.frame = 'hop_a'; return false; }
				if (t < 0.34) {
					var p = (t - 0.1) / 0.24;
					c.frame = 'hop_b';
					c.x = sx + dx * p;
					c.hopY = -Math.sin(Math.PI * p) * 5;
					return false;
				}
				c.hopY = 0;
				c.x = sx + dx;
				if (c.frame === 'hop_b') track(c.x, c.face);
				c.frame = 'hop_c';
				return t >= 0.44;
			}
		};
	}

	function bolt(x) {
		var sx, dur, last = 0;
		return {
			start: function (c) {
				sx = c.x;
				dur = Math.abs(x - sx) / 170;
				c.face = x > sx ? 1 : -1;
			},
			run: function (c, t) {
				var p = Math.min(1, t / dur), s = (t / 0.24) % 1;
				c.x = sx + (x - sx) * p;
				c.frame = s < 0.55 ? 'bolt_a' : 'bolt_b';
				c.hopY = s < 0.55 ? -Math.sin(s / 0.55 * Math.PI) * 4 : 0;
				if (Math.floor(t / 0.24) !== last) { last = Math.floor(t / 0.24); track(c.x, c.face); }
				return p >= 1;
			}
		};
	}

	function hopTo(c, api, to) {
		var x = c.x, n = 0;
		while (Math.abs(to - x) > 4) {
			var step = (to > x ? 1 : -1) * Math.min(Math.abs(to - x), rand(14, 20));
			c.push(hop(step));
			x += step;
			if (++n % 3 === 0 && chance(0.6)) c.push(api.pose(pick(['sit', 'ears_up']), rand(0.4, 1.4)));
		}
		c.push(api.pose('sit', rand(0.3, 0.8)));
	}

	function nibble(c, api) {
		var n = Math.floor(rand(8, 20));
		for (var i = 0; i < n; i++) c.push(api.pose('chew_a', 0.15), api.pose('chew_b', 0.15));
		c.push(api.pose('sit', rand(0.4, 1)), api.pose('blink', 0.13), api.pose('sit', rand(0.4, 1.2)));
	}

	function listen(c, api) {
		c.push(api.pose('ears_up', rand(1, 2.5)));
		if (chance(0.7)) c.push(api.pose('ears_turn', rand(0.4, 0.9)), api.pose('ears_up', rand(0.4, 1)));
	}

	function decide(c, api) {
		if (--c.visits < 0) { api.leave(c); return; }
		var r = Math.random();
		if (!c.landed || r < 0.35) {
			c.landed = true;
			var lawn = LAWN[c.scene];
			hopTo(c, api, c.visits && chance(0.5) ? Math.max(lawn[0], Math.min(lawn[1], c.x + rand(-60, 60))) : rand(lawn[0], lawn[1]));
			nibble(c, api);
		} else if (r < 0.6) nibble(c, api);
		else if (r < 0.75) listen(c, api);
		else if (r < 0.85) c.push(api.pose('groom', 0.5), api.pose('sit', 0.15), api.pose('groom', rand(0.6, 1.4)), api.pose('sit', 0.6));
		else if (r < 0.93) c.push(api.pose('stretch_up', rand(1.2, 2.4)), api.pose('sit', 0.6));
		else c.push(api.pose('front', rand(1.2, 2.5)), api.pose('sit', 0.5));
	}

	function edge(c) { return c.scene * W + (c.x < c.scene * W + W / 2 ? -30 : W + 30); }

	// where a party hat (hats.js) sits, for the New Year's party (events/party.js)
	var BRIM = {
		sit: [23, 9], ears_up: [23, 9], ears_turn: [23, 9], stretch_up: [20, 7], front: [14, 7], hop_a: [23, 12],
		hop_b: [24, 7], hop_c: [24, 11], blink: [23, 9]
	};

	WIB.addSpecies({
		code: 'ecot',
		bird: false,
		name: 'Eastern Cottontail',
		url: 'https://www.inaturalist.org/taxa/43111-Sylvilagus-floridanus',
		sheet: 'ecot.png',
		w: 34, h: 30,
		frames: ['sit', 'blink', 'chew_a', 'chew_b', 'ears_up', 'ears_turn', 'hop_a', 'hop_b', 'hop_c', 'bolt_a', 'bolt_b',
			'groom', 'stretch_up', 'freeze', 'front'],
		thumb: 'sit',
		anchor: {
			sit: [17, 30], blink: [17, 30], chew_a: [17, 30], chew_b: [17, 30], ears_up: [17, 30], ears_turn: [17, 30],
			hop_a: [17, 30], hop_b: [17, 30], hop_c: [17, 30], bolt_a: [17, 30], bolt_b: [17, 30],
			groom: [17, 30], stretch_up: [17, 30], freeze: [17, 30], front: [17, 30]
		},
		brim: BRIM,
		kit: 'walker',
		ownTracks: true, // not the birds' prints (ambience.js)
		when: { times: ['dawn', 'dusk'], weight: 1.1, max: 2 },
		init: function (c) {
			c.scene = Y.view.scene;
			if (c.scene && c.face > 0) { c.x = W + W + 20; c.face = -1; } // in the garden it comes past the flowers
			if (c.scene && chance(0.5)) WIB.api.fromBrush(c);
			c.visits = Math.floor(rand(6, 12));
		},
		leave: function (c, api) {
			// into the brush pile, or off past the edge
			if (c.scene && c.x > Y.DOORWAY.right.jamb + DOOR.near && chance(0.4)) {
				hopTo(c, api, Y.DOORWAY.right.jamb + DOOR.near);
				api.squeezeIn(c, Y.DOORWAY.right, DOOR);
			} else {
				hopTo(c, api, edge(c));
				c.push(api.call(api.gone));
			}
		},
		flee: function (c, api) {
			c.hopY = 0;
			c.push(api.pose('freeze', rand(0.5, 1.3)), bolt(edge(c)), api.call(api.gone));
		},
		decide: decide,
		still: function (api, make) {
			var a = make();
			a.x = Y.OX + 20; a.y = GROUND; a.frame = 'chew_a'; a.face = 1;
			return [a];
		}
	});

	// ------------------------------------------------------- tracks in snow

	var TRACK_LIFE = 90, tracks = [];
	var art = WIB.art ? WIB.art('ecot-track.png') : null;

	function track(x, face) {
		if (!Y.isWinter()) return;
		tracks.push({ x: x, y: GROUND + Math.floor(rand(0, 3)), face: face, life: TRACK_LIFE });
		if (tracks.length > 80) tracks.shift();
	}

	WIB.addAmbience({
		reset: function () { if (!Y.isWinter()) tracks = []; },
		update: function (dt) {
			tracks.forEach(function (t) { t.life -= dt; });
			tracks = tracks.filter(function (t) { return t.life > 0; });
		},
		under: function (ctx) {
			if (!art || !art.naturalWidth) return;
			tracks.forEach(function (t) {
				ctx.save();
				ctx.globalAlpha = Math.min(1, t.life / 30);
				ctx.translate(Math.round(t.x), t.y);
				ctx.scale(t.face, 1);
				ctx.drawImage(art, -5, 0);
				ctx.restore();
			});
		}
	});
})();
