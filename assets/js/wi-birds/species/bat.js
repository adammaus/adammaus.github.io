/*
 * WI Birds critter: Big Brown Bat.
 *
 * Spring to fall, at dusk and after dark. Swoops around over the yard with
 * quick, fluttery wingbeats and sudden turns, and goes after any miller moth
 * that is out (moths.js), scooping it up in its tail. Rests head down on the
 * oak's bark. Others pass by high overhead.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard, W = Y.W;
	var rand = Y.rand, chance = Y.chance;

	var BEAT = ['up', 'mid', 'down', 'mid'];
	var SPEED = 78;

	function prey(c, api) {
		return api.critters().filter(function (m) {
			return m.def.code === 'miller' && !m.gone && (!m.hunter || m.hunter === c) && Y.sceneOf(m.x) === c.scene &&
				m.x > c.scene * W + 8 && m.x < c.scene * W + W - 8 && m.frame !== 'rest';
		})[0];
	}

	// Steer for a point, turning at rate (radians a second) as it flies on.
	function steer(c, to, rate, dt) {
		var want = Math.atan2(to.y - c.y, to.x - c.x);
		var off = Math.atan2(Math.sin(want - c.heading), Math.cos(want - c.heading));
		c.heading += Math.max(-rate * dt, Math.min(rate * dt, off));
		c.x += Math.cos(c.heading) * SPEED * dt;
		c.y += Math.sin(c.heading) * SPEED * dt;
		var face = Math.cos(c.heading) > 0 ? 1 : -1;
		c.turning = Math.max(0, c.turning - dt);
		if (face !== c.face && Math.abs(Math.cos(c.heading)) > 0.2) {
			c.face = face;
			c.turning = 0.16;
		}
	}

	function wings(c, t) {
		// bursts of flapping with a short glide now and then
		c.frame = c.turning > 0 ? 'bank' : t % 1.7 > 1.45 ? 'glide' : BEAT[Math.floor(t / 0.06) % 4];
	}

	function hunt(api, secs) {
		var to = null, next = 0;
		return {
			run: function (c, t, dt) {
				var moth = prey(c, api), left = c.scene * W;
				if (moth) {
					moth.hunter = c;
					to = moth;
				} else if (t >= next || !to) {
					next = t + rand(0.7, 1.6);
					to = { x: left + rand(30, W - 40), y: rand(-18, 72) };
				}
				steer(c, to, moth ? 7 + t : 5, dt);
				c.y = Math.max(-34, Math.min(112, c.y));
				wings(c, t);
				if (moth && Math.abs(moth.x - c.x) < 8 && Math.abs(moth.y - c.y) < 8) {
					api.gone(moth);
					c.push(snap());
					return true;
				}
				return t > secs && !moth;
			}
		};
	}

	// tail scooped forward with the moth in it, still moving
	function snap() {
		return {
			run: function (c, t, dt) {
				c.x += Math.cos(c.heading) * SPEED * 0.6 * dt;
				c.y += Math.sin(c.heading) * SPEED * 0.3 * dt;
				c.frame = 'snap';
				return t > 0.35;
			}
		};
	}

	function flyTo(x, y) {
		return {
			run: function (c, t, dt) {
				var far = Math.sqrt((x - c.x) * (x - c.x) + (y - c.y) * (y - c.y));
				if (far < 5) { c.x = x; c.y = y; return true; }
				steer(c, { x: x, y: y }, 5 + t * 6, dt);
				wings(c, t);
				return false;
			}
		};
	}

	function roost(c, api) {
		c.push(flyTo(c.scene ? W + 6 : Y.OX + 270, c.scene ? 34 : 28), api.pose('cling', rand(2, 5)));
		if (chance(0.7)) c.push(api.pose('cling_look', rand(0.8, 1.6)), api.pose('cling', rand(1, 3)));
		c.push(api.call(function (b) { b.heading = b.scene ? 0.9 : 2.3; })); // lets go and drops away
	}

	function decide(c, api) {
		if (--c.visits < 0) { api.leave(c); return; }
		if (c.hunted && !prey(c, api) && chance(0.25)) { roost(c, api); return; }
		c.hunted = true;
		c.push(hunt(api, rand(4, 9)));
	}

	var def = {
		code: 'bat',
		bird: false,
		name: 'Big Brown Bat',
		url: 'https://www.inaturalist.org/taxa/40509-Eptesicus-fuscus',
		sheet: 'bat.png',
		w: 32, h: 34,
		frames: ['up', 'mid', 'down', 'glide', 'bank', 'snap', 'cling', 'cling_look', 'far_up', 'far_glide', 'far_down'],
		thumb: 'glide',
		// the body, set so that it stays level through the wingbeat; the feet when it hangs
		anchor: {
			up: [16, 18], mid: [16, 16], down: [16, 14], glide: [16, 15], bank: [16, 15], snap: [16, 15],
			cling: [16, 7], cling_look: [16, 7], far_up: [16, 16], far_glide: [16, 16], far_down: [16, 16]
		},
		kit: 'flier',
		flight: { frames: BEAT, speed: 110 },
		layer: 1,
		fearless: true,
		when: { seasons: ['spring', 'summer', 'fall'], times: ['dusk', 'night'], weight: 1, max: 2 },
		init: function (c) {
			var right = chance(0.5);
			c.scene = Y.view.scene;
			c.x = c.scene * W + (right ? W + 20 : -20);
			c.y = rand(-10, 50);
			c.heading = right ? Math.PI : 0;
			c.face = right ? -1 : 1;
			c.turning = 0;
			c.visits = Math.floor(rand(3, 7));
		},
		decide: decide,
		leave: function (c, api) {
			var left = c.scene * W, x = c.x < left + W / 2 ? left - 40 : left + W + 40;
			c.push(flyTo(x, rand(-20, 30)), api.call(api.gone));
		},
		still: function (api, make) {
			var a = make();
			a.x = Y.OX + 60; a.y = 10; a.frame = 'up'; a.face = 1;
			return [a];
		}
	};
	WIB.addSpecies(def);

	WIB.addEvent({
		name: 'Bat catches a moth',
		critter: 'bat',
		when: { seasons: ['spring', 'summer', 'fall'], times: ['night'] },
		every: [180, 480],
		start: function (api) {
			var millers = api.species('miller');
			if (!millers || !api.species('bat')) return {};
			var bat = api.critters().filter(function (c) { return c.def === def && !c.leaving && c.scene === Y.view.scene; })[0];
			if (!bat && api.countOf(def) < api.maxOf(def)) bat = api.spawn(def);
			if (!bat) return {};
			bat.visits = Math.max(bat.visits, 2);
			if (!prey(bat, api) && api.countOf(millers) < api.maxOf(millers)) {
				var m = api.spawn(millers); // on the far side, so there's a chase
				m.x = bat.scene * W + (bat.x < bat.scene * W + W / 2 ? W - 60 : 60);
				m.y = rand(10, 60);
			}
			return {};
		},
		update: function () { return true; }
	});

	// ------------------------------------------------ bats high overhead

	WIB.addEvent({
		name: 'Bats overhead',
		critter: 'bat',
		behindOak: true,
		when: { seasons: ['spring', 'summer', 'fall'], times: ['dusk', 'night'] },
		every: [90, 300],
		start: function (api) {
			if (!api.species('bat')) return { over: true };
			var dir = chance(0.5) ? 1 : -1, left = Y.view.scene * W, bats = [];
			for (var i = 0, n = Math.floor(rand(3, 7)); i < n; i++) {
				bats.push({ x: left + (dir > 0 ? -20 : W + 20) - dir * rand(0, 130), y: rand(-30, 5), t: rand(0, 6), speed: rand(34, 46) });
			}
			return { dir: dir, left: left, bats: bats };
		},
		update: function (s, dt) {
			if (s.over) return true;
			s.bats.forEach(function (b) {
				b.t += dt;
				b.x += s.dir * (b.speed + Math.sin(b.t * 2.6) * 30) * dt;
				b.y += Math.cos(b.t * 3.3) * 16 * dt;
			});
			return s.bats.every(function (b) { return s.dir > 0 ? b.x > s.left + W + 20 : b.x < s.left - 20; });
		},
		draw: function (ctx, s) {
			if (s.over) return;
			s.bats.forEach(function (b) {
				var i = def.frames.indexOf(['far_up', 'far_glide', 'far_down', 'far_glide'][Math.floor(b.t / 0.08) % 4]);
				ctx.drawImage(def.sprite.image, i * def.w, 0, def.w, def.h, Math.round(b.x) - 16, Math.round(b.y) - 16, def.w, def.h);
			});
		}
	});
})();
