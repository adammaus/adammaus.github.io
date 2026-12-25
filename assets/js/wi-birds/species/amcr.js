/*
 * WI Birds species: American Crow (AMCR), plus two crow events.
 *
 * Crows are year-round in Madison. One drops into the yard now and then to
 * strut about the lawn with that unhurried, slightly disdainful walk, peck
 * at the grass, caw (wind up, then a bow with the tail flicked) and leave.
 * On cold days it puffs up. Sometimes it sits up on the oak limb instead.
 *
 * "Crow flyover": a few crows pass far off behind the yard, small and hazy,
 * mostly at dawn and dusk when they commute to and from the roost.
 *
 * "Crows and a mouse": a dead mouse turns up on the lawn. One crow lands,
 * struts over, and works on it. A second one lands nearby, caws and waits
 * its turn with a scoff; once the first leaves, it struts in and finishes
 * the job.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var SPOTS = Y.SPOTS;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick;

	var LAWN = [Y.OX + 10, Y.W - 50]; // open grass, clear of the bath
	var STRUT = ['strut_1', 'strut_2', 'strut_3', 'strut_4'];
	var BILL = 15; // the bill tip reaches this far ahead of the feet when pecking
	var def; // the species, once registered

	function clampX(x) {
		return Math.max(LAWN[0], Math.min(LAWN[1], x));
	}

	function strut(c, api, dx) {
		return api.step(dx, 3, STRUT, 0.22);
	}

	function caw(c, api) {
		var n = Math.floor(rand(2, 4));
		c.push(api.pose('stand', rand(0.2, 0.4)));
		for (var i = 0; i < n; i++) c.push(api.pose('caw_a', 0.3), api.pose('caw_b', 0.35));
		c.push(api.pose('stand', rand(0.3, 0.6)));
	}

	function look(c, api) {
		var still = Y.isWinter() && chance(0.4) ? 'puff' : 'stand';
		c.push(api.pose(still, rand(0.6, 1.4)), api.pose('blink', 0.12), api.pose(still, rand(0.4, 1)));
		if (chance(0.35)) c.push(api.pose('scoff', rand(0.8, 1.4)), api.pose('stand', 0.25));
	}

	// a stretch of lawn patrol: strut, peck, look around, caw
	function patrol(c, api) {
		var rounds = Math.floor(rand(2, 5));
		var x = c.x;
		var face = pick([-1, 1]);
		for (var i = 0; i < rounds; i++) {
			var r = Math.random();
			if (r < 0.5) {
				var dx = face * Math.floor(rand(12, 30));
				if (clampX(x + dx) !== x + dx) { dx = -dx; face = -face; }
				x += dx;
				c.push(strut(c, api, dx), api.pose('stand', rand(0.2, 0.4)));
				var pecks = Math.floor(rand(1, 3));
				for (var p = 0; p < pecks; p++) c.push(api.pose('peck', 0.18), api.pose('stand', rand(0.2, 0.4)));
				if (chance(0.3)) face = -face;
			} else if (r < 0.75) {
				look(c, api);
			} else {
				caw(c, api);
			}
		}
	}

	function goLawn(c, api) {
		c.push(api.fly(null, clampX(rand(LAWN[0], LAWN[1])), Y.GROUND), api.pose('stand', rand(0.4, 0.8)));
	}

	function goLimb(c, api) {
		var spots = api.freeSpots(function (s, k) { return k === 'upper0' || k === 'upper1'; });
		if (!spots.length) return false;
		c.push(api.fly(pick(spots)));
		return true;
	}

	function decide(c, api) {
		if (c.scripted) { api.leave(c); return; } // its event is done with it
		var kind = c.spot ? SPOTS[c.spot].kind : null;

		if (!c.landed) {
			c.landed = true;
			if (chance(0.2) && goLimb(c, api)) return;
			goLawn(c, api);
			return;
		}

		c.visits--;
		if (c.visits <= 0) { api.leave(c); return; }
		if (kind === 'branch') {
			look(c, api);
			if (chance(0.5)) caw(c, api);
			c.visits = Math.min(c.visits, 1);
			if (chance(0.6)) goLawn(c, api);
			return;
		}
		patrol(c, api);
	}

	def = {
		code: 'amcr',
		name: 'American Crow',
		url: 'https://www.inaturalist.org/taxa/8021-Corvus-brachyrhynchos',
		sheet: 'amcr.png',
		w: 56, h: 36,
		frames: ['stand', 'blink', 'scoff', 'strut_a', 'strut_b', 'peck', 'tug', 'caw_a', 'caw_b', 'puff',
			'up', 'mid', 'down', 'glide', 'land', 'far_up', 'far_down', 'mouse',
			'strut_1', 'strut_2', 'strut_3', 'strut_4'],
		// standing frames are anchored between the feet
		anchor: {
			stand: [31, 35], blink: [31, 35], scoff: [31, 35], strut_a: [31, 35], strut_b: [31, 35],
			peck: [29, 35], tug: [30, 35], caw_a: [31, 35], caw_b: [31, 35], puff: [31, 35],
			up: [30, 20], mid: [30, 20], down: [30, 20], glide: [30, 20], land: [34, 31],
			far_up: [30, 18], far_down: [30, 18], mouse: [30, 35],
			strut_1: [31, 35], strut_2: [31, 35], strut_3: [31, 35], strut_4: [31, 35]
		},
		kit: 'flier',
		haunts: 0,
		fearless: true, // a Cooper's Hawk is no threat to a grown crow
		flight: {
			// slow, steady rowing wingbeats, then a flared landing
			frames: ['up', 'mid', 'down', 'mid'],
			glide: 'land',
			flareToGround: true,
			speed: 85,
			landFrame: function () { return 'stand'; }
		},
		// year-round, dawn to dusk, now and then
		when: { times: ['dawn', 'day', 'dusk'], weight: 0.35, max: 3 },
		init: function (c) {
			c.frame = 'up';
			c.landed = false;
			c.visits = Math.floor(rand(2, 4));
		},
		decide: decide,
		still: function (api, make) {
			var a = make();
			a.x = Y.OX + 200; a.y = Y.GROUND; a.frame = Y.isWinter() ? 'puff' : 'stand'; a.face = -1;
			return [a];
		}
	};
	WIB.addSpecies(def);

	// draw one frame straight from the crow atlas (for props and far birds)
	function drawFrame(ctx, frame, x, y, face, alpha) {
		var img = def.sprite.image, w = def.w, h = def.h;
		var i = def.frames.indexOf(frame), a = def.anchor[frame];
		ctx.save();
		ctx.globalAlpha = alpha || 1;
		if (face < 0) {
			ctx.translate(Math.round(x - (w - a[0])) + w, Math.round(y - a[1]));
			ctx.scale(-1, 1);
			ctx.drawImage(img, i * w, 0, w, h, 0, 0, w, h);
		} else {
			ctx.drawImage(img, i * w, 0, w, h, Math.round(x - a[0]), Math.round(y - a[1]), w, h);
		}
		ctx.restore();
	}

	// ------------------------------------------------------ crow flyover

	var FLOCK_EDGE = 60; // room on either side of the scene to fly in from
	var flock = document.createElement('canvas');
	flock.width = Y.W + 2 * FLOCK_EDGE;
	flock.height = Y.H;

	WIB.addEvent({
		name: 'Crow flyover',
		critter: 'amcr',
		when: { times: ['dawn', 'day', 'dusk'] },
		every: [150, 480],
		behindOak: true, // they're far off
		start: function (api) {
			if (!api.species('amcr')) return { over: true };
			var dir = chance(0.5) ? 1 : -1, n = Math.floor(rand(2, 6)), left = Y.view.scene * Y.W; // over the scene on screen
			var birds = [];
			for (var i = 0; i < n; i++) {
				birds.push({ x: left + (dir > 0 ? -30 : Y.W + 30) - dir * rand(0, 70), y: rand(-34, -14), t: rand(0, 1), speed: rand(26, 34) });
			}
			return { dir: dir, birds: birds, left: left };
		},
		update: function (s, dt) {
			if (s.over) return true;
			s.birds.forEach(function (b) {
				b.t += dt;
				b.x += s.dir * b.speed * dt;
				b.y -= 0.6 * dt;
			});
			return s.birds.every(function (b) { return s.dir > 0 ? b.x > s.left + Y.W + 30 : b.x < s.left - 30; });
		},
		draw: function (ctx, s) {
			if (s.over) return;
			// The haze goes over the flock as a whole: crows seen through each
			// other would be darker where they overlap.
			var c = flock.getContext('2d');
			c.clearRect(0, 0, flock.width, flock.height);
			c.save();
			c.translate(FLOCK_EDGE - s.left, Y.OY);
			s.birds.forEach(function (b) { drawFrame(c, Math.floor(b.t / 0.2) % 2 ? 'far_down' : 'far_up', b.x, b.y, s.dir); });
			c.restore();
			ctx.save();
			ctx.globalAlpha = 0.6;
			ctx.drawImage(flock, s.left - FLOCK_EDGE, -Y.OY);
			ctx.restore();
		}
	});

	// ------------------------------------------------- crows and a mouse

	var UNCLAIMED = 20; // seconds until a mouse nobody took is gone

	// a task that waits until test() is true
	function until(test) {
		return { run: function () { return test(); } };
	}

	WIB.addEvent({
		name: 'Crows and a mouse',
		critter: 'amcr',
		scene: 0,
		when: { times: ['dawn', 'day'] },
		every: [360, 1080],
		start: function (api) {
			var crows = api.species('amcr');
			if (!crows) return { over: true };
			// it takes two: any crows already here make room, all but one
			api.critters().filter(function (c) { return c.def === crows && !c.gone && !c.leaving; }).slice(1).forEach(function (c) {
				c.clear();
				api.leave(c);
			});
			// on the open lawn, clear of the feeder pole
			var mx = chance(0.6) ? rand(Y.OX + 40, Y.OX + 100) : rand(Y.OX + 140, Y.OX + 165);
			var s = { t: 0, x: mx, mouse: true, a: null, b: null, left: 0 };
			var a = s.a = api.spawn(crows);
			a.clear();
			a.scripted = a.summoned = true;
			a.x = -30;
			a.y = rand(20, 60);
			// lands a short strut away, eyes the mouse, then gets to work
			var landX = s.x - BILL - rand(30, 45);
			a.push(api.fly(null, landX, Y.GROUND), api.pose('stand', 0.5), api.pose('blink', 0.12), api.pose('stand', 0.4),
				strut(a, api, 20), api.pose('stand', 0.3), api.pose('scoff', 1), api.pose('stand', 0.25),
				strut(a, api, s.x - BILL - landX - 20), api.pose('stand', 0.2));
			for (var i = 0; i < 3; i++) a.push(api.pose('peck', 0.18), api.pose('stand', 0.22), api.pose('tug', 0.5));
			a.push(api.pose('stand', 0.8), api.call(function () { s.aDone = true; }),
				until(function () { return !s.b || s.b.gone || s.bWaiting; }), api.pose('stand', 0.6));
			caw(a, api);
			a.push(api.pose('peck', 0.2), api.pose('stand', 0.3));
			return s;
		},
		update: function (s, dt, api) {
			if (s.over) return true;
			s.t += dt;
			var a = s.a, b = s.b;
			if (!b && s.aDone && !api.packed()) {
				// a second crow shows up and waits its turn on the far side
				b = s.b = api.spawn(api.species('amcr'));
				b.clear();
				b.scripted = b.summoned = true;
				b.x = Y.W + 30;
				b.y = rand(10, 50);
				var bx = Math.min(Y.W - 40, s.x + BILL + rand(45, 60));
				b.push(api.fly(null, bx, Y.GROUND), api.pose('stand', 0.3));
				caw(b, api);
				b.push(api.pose('scoff', 1.4), api.pose('stand', 0.3), api.call(function () { s.bWaiting = true; }),
					until(function () { return a.gone || a.leaving; }), api.pose('blink', 0.12), api.pose('stand', 0.8),
					strut(b, api, s.x + BILL - bx), api.pose('stand', 0.2));
				for (var i = 0; i < 2; i++) b.push(api.pose('peck', 0.18), api.pose('stand', 0.25), api.pose('tug', 0.5));
				// and flies off with it
				b.push(api.pose('stand', 0.5), api.call(function () { s.mouse = false; s.carried = b; }));
			}
			if (!b && s.aDone && api.packed() && a.leaving && s.mouse) s.mouse = false; // nobody else came: A took it
			if (!(a.gone || a.leaving) || (b && !b.gone)) return false;
			if (s.mouse) s.left += dt; // both were chased off before one could take it
			return !s.mouse || s.left > UNCLAIMED;
		},
		draw: function (ctx, s) {
			if (s.over || !s.mouse) return;
			drawFrame(ctx, 'mouse', s.x, Y.GROUND, 1, Math.max(0.05, Math.min(1, UNCLAIMED - s.left)));
		}
	});
})();
