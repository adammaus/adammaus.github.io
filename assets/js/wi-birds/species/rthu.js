/*
 * WI Birds critter: Ruby-throated Hummingbird, male and female.
 *
 * Summer only. Zips to the garden, hangs in the air on blurred wings, and
 * drinks from the cardinal flowers, milkweed and coneflowers, backing off between sips. The
 * male's throat flashes ruby when it catches the light. Sips sap from the
 * wells a sapsucker drilled in the oak. Rests on the oak
 * between rounds, and won't share: one chases another out of the garden.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard, SPOTS = Y.SPOTS;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick;

	var BLUR = 0.045; // seconds per wing frame

	function wings(t, a, b) { return Math.floor(t / BLUR) % 2 ? b : a; }

	// Hang in the air, drifting a little; flash: the gorget catches the sun.
	function hover(secs, flash) {
		var x0, y0;
		return {
			start: function (c) { x0 = c.x; y0 = c.y; },
			run: function (c, t) {
				c.frame = wings(t, flash && t % 0.6 > 0.25 ? 'hover_flash' : 'hover_a', 'hover_b');
				c.x = x0 + Math.round(Math.sin(t * 2.7) * 0.7);
				c.y = y0 + Math.round(Math.sin(t * 5) * 0.8);
				if (t < secs) return false;
				c.x = x0;
				c.y = y0;
				return true;
			}
		};
	}

	// Ease to a point nearby without turning around.
	function drift(x, y, secs, frames) {
		var sx, sy;
		return {
			start: function (c) { sx = c.x; sy = c.y; },
			run: function (c, t) {
				var p = Math.min(1, t / secs);
				c.x = sx + (x - sx) * p;
				c.y = sy + (y - sy) * p;
				c.frame = wings(t, frames[0], frames[1] || frames[0]);
				return p >= 1;
			}
		};
	}

	function sip(secs) {
		return { run: function (c, t) { c.frame = wings(t, 'probe', 'probe_b'); return t >= secs; } };
	}

	// A straight, fast dart that brakes into a hover.
	function dart(x, y) {
		var sx, sy, dur;
		return {
			start: function (c) {
				sx = c.x;
				sy = c.y;
				if (Math.abs(x - sx) > 1) c.face = x > sx ? 1 : -1;
				dur = Math.max(0.15, Math.sqrt((x - sx) * (x - sx) + (y - sy) * (y - sy)) / 210);
			},
			run: function (c, t) {
				var p = Math.min(1, t / dur), e = 1 - Math.pow(1 - p, 2);
				c.x = sx + (x - sx) * e;
				c.y = sy + (y - sy) * e;
				c.frame = p > 0.85 ? wings(t, 'hover_a', 'hover_b') : 'dart';
				return p >= 1;
			}
		};
	}

	function free(api, kind) {
		return api.freeSpots(function (s) { return s.kind === kind && !s.roof; });
	}

	function drink(c, api, name) {
		var s = SPOTS[name];
		// come at it from the near side, but stay inside the yard's far edge
		var face = s.faceRight || c.x <= s.x || s.x > Y.WW - 25 ? 1 : -1;
		// where the feet go so the bill tip (11 or 12 px ahead, 5 up) is in the blossom
		var x = s.x - face * (s.reach || 1) - (face > 0 ? 11 : -12), y = s.y + 5;
		api.claim(c, name);
		c.push(dart(x - face * 6, y - 1), api.faceTo(face), hover(rand(0.4, 1), chance(0.5)));
		var sips = Math.floor(rand(2, 5));
		for (var i = 0; i < sips; i++) {
			c.push(drift(x, y + (i % 2 ? s.dip || 0 : 0), 0.15, ['probe', 'probe_b']), sip(rand(0.6, 1.6)));
			c.push(drift(x - face * 5, y - 2, 0.2, ['back_off']), hover(rand(0.3, 0.9), chance(0.4)));
		}
	}

	function rest(c, api) {
		var spots = free(api, 'branch');
		if (!spots.length) { c.push(hover(rand(0.5, 1))); return; }
		var name = pick(spots), s = SPOTS[name];
		api.claim(c, name);
		c.push(dart(s.x, s.y - 5), drift(s.x, s.y, 0.2, ['hover_a', 'hover_b']));
		var n = Math.floor(rand(2, 5));
		for (var i = 0; i < n; i++) {
			c.push(api.pose('perch', rand(0.8, 2)), api.pose('blink', 0.12), api.pose('perch', rand(0.4, 1)));
			c.push(api.pose(pick(['look', 'tail_flick']), rand(0.2, 0.8)));
		}
		c.push(api.pose('perch', 0.4));
	}

	// Stay hot on another one's tail, a beat behind, until it's gone.
	function pursue(rival) {
		var trail = [];
		return {
			run: function (c, t, dt) {
				trail.push({ t: t, x: rival.x, y: rival.y, face: rival.face });
				while (trail.length > 1 && trail[1].t <= t - 0.16) trail.shift();
				var to = trail[0], dx = to.x - c.x, dy = to.y - c.y, far = Math.sqrt(dx * dx + dy * dy);
				var k = far ? Math.min(1, 460 * dt / far) : 0; // faster than a dart, so it catches up
				c.x += dx * k;
				c.y += dy * k;
				c.face = Math.abs(dx) > 12 ? (dx > 0 ? 1 : -1) : to.face;
				c.frame = 'dart';
				if (!rival.gone && t < 2.2) return false;
				c.chasing = false;
				return true;
			}
		};
	}

	function chase(c, rival, api) {
		api.claim(c, null);
		api.claim(rival, null);
		c.chasing = rival.chasing = true;
		rival.clear();
		rival.visits = 0;
		// a few tight laps over the garden, and out
		var mid = Math.max(Y.W + 60, Math.min(Y.WW - 70, rival.x)), dir = c.x < rival.x ? 1 : -1;
		for (var i = 0; i < 4; i++) {
			rival.push(dart(mid + dir * rand(35, 60), rand(25, 95)));
			dir = -dir;
		}
		rival.push(api.call(function (r) { api.leave(r); }));
		c.push(pursue(rival), hover(rand(0.6, 1.2), true));
		c.visits++; // it won, so it stays for another
	}

	function decide(c, api) {
		c.visits--;
		if (c.visits < 0) { api.leave(c); return; }
		var rival = api.critters().filter(function (o) {
			return o !== c && o.def === c.def && !o.leaving && !o.gone && !o.chasing && !(o.frozen > 0) && o.x > Y.W && c.x > Y.W;
		})[0];
		if (rival && chance(0.4)) { chase(c, rival, api); return; }
		// the sapsucker's wells, when no woodpecker is on the trunk
		if (Y.season() === 'summer' && c.spot !== 'sapWells' && !api.isTaken('sapWells') && !api.isTaken('trunk') &&
			api.species('ybsa') && chance(Y.view.scene === 0 ? 0.4 : 0.1)) {
			drink(c, api, 'sapWells');
			return;
		}
		var flowers = free(api, 'nectar');
		if (Y.season() === 'summer' && flowers.length && (!c.fed || chance(0.65))) {
			c.fed = true;
			// cardinal flowers most of the time
			var best = flowers.filter(function (k) { return SPOTS[k].favorite; });
			drink(c, api, pick(best.length && chance(0.6) ? best : flowers));
		} else rest(c, api);
	}

	WIB.addSpecies({
		code: 'rthu',
		name: 'Ruby-throated Hummingbird',
		url: 'https://www.inaturalist.org/taxa/6432-Archilochus-colubris',
		sheet: 'rthu.png',
		w: 22, h: 14,
		sexes: ['m', 'f'],
		frames: ['perch', 'blink', 'look', 'tail_flick', 'hover_a', 'hover_b', 'hover_flash', 'probe', 'probe_b', 'dart', 'back_off'],
		thumb: 'perch',
		// the feet; hovering uses the same point, so lift-off doesn't jump
		anchor: {
			perch: [10, 13], blink: [10, 13], look: [10, 13], tail_flick: [10, 13],
			hover_a: [10, 13], hover_b: [10, 13], hover_flash: [10, 13],
			probe: [10, 13], probe_b: [10, 13], dart: [9, 11], back_off: [10, 13]
		},
		kit: 'flier',
		flight: { frames: ['dart'], speed: 170, landFrame: function () { return 'hover_a'; } },
		when: { seasons: ['summer'], times: ['dawn', 'day', 'dusk'], weight: 1.2, max: 3 },
		init: function (c) {
			c.visits = Math.floor(rand(4, 8));
			c.fed = false;
		},
		decide: decide,
		still: function (api, make) {
			var s = SPOTS.cardinal0, a = make();
			a.x = s.x - 13; a.y = s.y + 5; a.frame = 'probe'; a.face = 1;
			return [a];
		}
	});
})();
