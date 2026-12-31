/*
 * WI Birds: midges, the kind that doesn't bite (Chironomidae).
 *
 * On spring and summer days they rise off the pond and the lawn and dance in
 * a little swarm for a while, one swarm in each scene. The swallows fly right
 * through and eat what they can (species/swallows.js); more come up after.
 *
 * WIBirds.midges:
 *   out()           whether it's the season and the time of day for them
 *   swarm(scene)    { x, y } of the swarm there if it makes a meal, or null
 *   gather(scene)   they all come up now
 *   snap(x, y)      a bill at x, y eats the ones in reach and stirs up the rest
 *   at(x, y)        whether that's in a swarm, for the name tag
 *   picture(R)      a small swarm for the list, 20 x 20
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addAmbience) return;
	var Y = WIB.yard;
	var rand = Y.rand, chance = Y.chance, ease = Y.ease;

	var SIZE = 24, MEAL = 9; // midges in a swarm, and how many are worth a trip
	var WIDE = 8, TALL = 13; // half of it, in pixels
	var REACH = 5; // of an open bill
	var BODY = '#3b322e', WING = '#8d857c';

	// The middle of each, over a landmark as real ones do, and what they come up from.
	var SWARMS = [
		{ x: 258, y: 98, floor: Y.GROUND + 2 },
		{ x: Y.W + 134, y: 98, floor: Y.GROUND + 11 } // the pond
	];

	function out() {
		var s = Y.season();
		return (s === 'spring' || s === 'summer') && !Y.isNight();
	}

	// up: 0 on the ground or the water, 1 in the swarm. dx, dy: how far it was
	// blown off its place, and vx, vy how fast.
	function midge(up) {
		return {
			up: up, rise: rand(2, 4), near: chance(0.5), color: chance(0.3) ? WING : BODY,
			wide: rand(0.3, 1) * WIDE, tall: rand(0.3, 1) * TALL, side: rand(1.4, 3), bob: rand(1.8, 4), t: rand(0, 60),
			dx: 0, dy: 0, vx: 0, vy: 0
		};
	}
	function fill(s, up) { while (s.midges.length < SIZE) s.midges.push(midge(up)); }

	function place(s, m) {
		var x = s.x + Math.sin(s.t * 0.23) * 4 + Math.sin(m.t * m.side) * m.wide;
		var y = s.y + Math.sin(s.t * 0.31) * 3 + Math.sin(m.t * m.bob) * m.tall;
		return { x: x + m.dx, y: s.floor + (y - s.floor) * ease(m.up) + m.dy };
	}

	function draw(ctx, near) {
		if (!out()) return;
		SWARMS.forEach(function (s) {
			s.midges.forEach(function (m) {
				if (m.near !== near) return;
				var at = place(s, m);
				ctx.fillStyle = m.color;
				ctx.fillRect(Math.round(at.x), Math.round(at.y), 1, 1);
			});
		});
	}

	WIB.addAmbience({
		reset: function () {
			SWARMS.forEach(function (s) {
				s.t = rand(0, 60);
				s.midges = [];
				s.dancing = out() && chance(0.6);
				s.spell = rand(40, 120); // until they stop, or start
				s.next = 0; // until one more comes up
				if (s.dancing) fill(s, 1);
			});
		},
		update: function (dt) {
			if (!out()) return;
			SWARMS.forEach(function (s) {
				s.t += dt;
				s.spell -= dt;
				if (s.spell <= 0) {
					s.dancing = !s.dancing;
					s.spell = s.dancing ? rand(80, 160) : rand(50, 120);
				}
				s.next -= dt;
				if (s.dancing && s.next <= 0 && s.midges.length < SIZE) {
					s.midges.push(midge(0));
					s.next = rand(0.4, 1.2);
				}
				s.midges = s.midges.filter(function (m) {
					m.t += dt;
					m.up = Math.min(1, m.up + (s.dancing ? dt : -dt) / m.rise);
					// blown about, and back
					var slows = Math.exp(-3 * dt), back = Math.exp(-dt);
					m.dx = (m.dx + m.vx * dt) * back;
					m.dy = (m.dy + m.vy * dt) * back;
					m.vx *= slows;
					m.vy *= slows;
					return m.up > 0;
				});
			});
		},
		// half of them behind whoever flies through, half in front
		under: function (ctx) { draw(ctx, false); },
		over: function (ctx) { draw(ctx, true); }
	});

	WIB.midges = {
		out: out,
		swarm: function (scene) {
			var s = SWARMS[scene];
			var up = s.midges.filter(function (m) { return m.up === 1; }).length;
			return out() && s.dancing && up >= MEAL ? { x: s.x, y: s.y } : null;
		},
		gather: function (scene) {
			var s = SWARMS[scene];
			if (!out()) return;
			if (!s.dancing) fill(s, 0);
			s.dancing = true;
			s.spell = Math.max(s.spell, 60);
		},
		snap: function (x, y) {
			SWARMS.forEach(function (s) {
				s.midges = s.midges.filter(function (m) {
					var at = place(s, m), far = Math.max(Math.abs(at.x - x), Math.abs(at.y - y));
					if (far <= REACH) return false;
					if (far <= 3 * REACH) {
						m.vx += rand(-9, 9);
						m.vy += rand(-9, 9);
					}
					return true;
				});
			});
		},
		at: function (x, y) {
			return SWARMS.some(function (s) {
				return out() && s.dancing && Math.abs(x - s.x) <= WIDE + 2 && Math.abs(y - s.y) <= TALL + 2;
			});
		},
		picture: function (R) {
			[[9, 1], [5, 4], [13, 3], [8, 7], [15, 8], [3, 10], [11, 10], [6, 13], [14, 13], [9, 15], [4, 17], [12, 18]].forEach(function (p, i) {
				R(p[0], p[1], p[0], p[1], i % 3 ? BODY : WING);
			});
		}
	};
})();
