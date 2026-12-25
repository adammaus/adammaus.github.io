/*
 * WI Birds species: Great Horned Owl (GHOW).
 *
 * The yard's night bird, and the biggest sprite (40 px tall, 56x40 frames
 * so the spread wings fit). It glides in silently after dusk and sits in
 * the oak: slow blinks, a sleepy half-lidded look with the ear tufts down,
 * looks left and right, now and then turns its head all the way around,
 * bobs its head side to side to judge distance, and hoots with the white
 * throat puffing out (more often in the December to February courtship
 * season). It puffs up on cold nights. Sometimes it drops off the branch,
 * glides down to the snow, pounces talons first, mantles over its catch
 * for a moment with its wings draped like a cape, then flies back up or
 * off. Other times it swoops through without landing: talons out, a
 * snatch off the snow, and on it flies. And if a mouse is out in the open,
 * it may go for that, and carry it off into the night. It hunts in both
 * scenes: under the feeder, and by the pond from the limb above it.
 *
 * Now and then it coughs up a pellet, which drops to the grass and lies there
 * for a while.
 *
 * At dawn the chickadees sometimes find it and mob it until it leaves
 * (events/mob.js directs that scene).
 *
 * Perched frames face the viewer; flight and ground frames face right and
 * are mirrored when it heads left. One owl at a time.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var SPOTS = Y.SPOTS;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick;

	// open snow or grass it can drop onto, by scene: around the feeder, and
	// between the pond and the garden bed
	var HUNT_X = [[Y.OX + 30, Y.OX + 200], [Y.W + 150, Y.W + 250]];
	var FLAPS = ['flap_up', 'flap_up', 'glide', 'flap_down', 'flap_down', 'tuck']; // slow, deep wingbeats
	var LIFT = 12; // from the reaching talons (pounce) up to the body the flight frames hang from

	function courting() {
		var m = Y.madison().month;
		return m === 11 || m === 0 || m === 1;
	}

	function rest(c, api) {
		var still = Y.isWinter() && chance(0.4) ? 'puff' : 'perch';
		c.push(api.faceTo(1), api.pose(still, rand(1.5, 3.5)));
		if (chance(0.7)) c.push(api.pose('blink', 0.22), api.pose(still, rand(1, 2.5)));
		if (chance(0.3)) c.push(api.pose('sleepy', rand(1.5, 3)), api.pose('blink', 0.22), api.pose(still, rand(0.6, 1.2)));
	}

	function lookAround(c, api) {
		var first = pick(['look_l', 'look_r']);
		c.push(api.pose(first, rand(0.8, 1.6)));
		if (chance(0.35)) {
			// the big turn: all the way around, then back
			c.push(api.pose('back', rand(1.2, 2.2)), api.pose(first === 'look_l' ? 'look_r' : 'look_l', rand(0.5, 1)));
		} else if (chance(0.6)) {
			c.push(api.pose(first === 'look_l' ? 'look_r' : 'look_l', rand(0.8, 1.4)));
		}
		c.push(api.pose('perch', rand(0.6, 1.2)));
	}

	// Sways its head side to side to judge how far away something is.
	function bob(c, api) {
		var n = Math.floor(rand(2, 4));
		for (var i = 0; i < n; i++) c.push(api.pose('bob_l', 0.22), api.pose('bob_r', 0.22));
		c.push(api.pose('perch', rand(0.6, 1.2)));
	}

	// hoo h'HOO hoo hoo: the throat puffs out on each note, with a bow on the long one.
	function hoot(c, api) {
		var notes = [0.3, 0.55, 0.3, 0.3];
		c.push(api.pose('perch', rand(0.3, 0.6)));
		for (var i = 0; i < notes.length; i++) {
			c.push(api.pose(i === 1 ? 'hoot_b' : 'hoot_a', notes[i]), api.pose('perch', 0.18));
		}
		c.push(api.pose('perch', rand(0.8, 1.6)));
		if (chance(courting() ? 0.6 : 0.3)) hearAnswer(c, api);
	}

	// Its mate hoots back from somewhere past the edge of the yard, on the
	// side away from the oak. Ours turns to listen.
	function hearAnswer(c, api) {
		var side = Y.sceneOf(c.x) ? 1 : -1;
		c.push({
			start: function (b) { b.answer = { t: 0, side: side }; },
			run: function (b, t) {
				b.answer.t = t;
				b.frame = t < 0.5 ? 'perch' : side < 0 ? 'look_l' : 'look_r';
				if (t < ANSWER[ANSWER.length - 1] + 1.8) return false;
				b.answer = null;
				return true;
			}
		}, api.pose('perch', 0.4));
		if (chance(0.5)) c.push(api.pose('blink', 0.12), api.pose('perch', rand(0.5, 1)));
	}
	var ANSWER = [0.4, 1.2, 1.6, 2.4, 3.1]; // when each hoo comes

	function drawAnswer(ctx, c) {
		if (!c.answer || !/^(perch|look_.)$/.test(c.frame)) return;
		var a = c.answer, left = Y.sceneOf(c.x) * Y.W;
		ANSWER.forEach(function (at, i) {
			var age = a.t - at;
			if (age < 0 || age > 1.6) return;
			// each drifts in from the edge and fades
			var x = 5 + (i % 3) * 5 + age * 7, y = 34 - (i % 2) * 8 - age * 5;
			ctx.globalAlpha = Math.min(1, (1.6 - age) / 0.8);
			Y.spell(ctx, 'hoo', left + (a.side < 0 ? x : Y.W - 11 - x), y, '#dfe6f7');
		});
		ctx.globalAlpha = 1;
	}

	function goBranch(c, api) {
		var spots = api.freeSpots(Y.onTree); // not the feeder roof
		if (!spots.length) return false;
		c.push(api.fly(pick(spots)), api.faceTo(1));
		return true;
	}

	// Drop off the branch, glide down to the snow, pounce talons first, then
	// mantle: hunch over the catch (or an empty patch) with the wings draped.
	function hunt(c, api) {
		var open = HUNT_X[Y.sceneOf(c.x)], x = rand(open[0], open[1]);
		c.push(
			api.pose('bob_l', 0.22), api.pose('bob_r', 0.22), api.pose('bob_l', 0.22), api.pose('perch', 0.3),
			api.fly(null, x, Y.GROUND, { frames: ['glide'], glide: 'pounce', speed: 110, landFrame: function () { return 'pounce'; } }),
			api.pose('pounce', 0.25),
			api.pose('mantle', rand(0.5, 0.9)), // quick: the ground is no place to linger
			api.pose('pounce', 0.15)
		);
	}

	// A swoop without stopping: dive with the talons out, snatch something off
	// the snow in passing (a puff of snow flies up), and carry on flying.
	function snatch(x0, y0, x1, y1, api) {
		var dur, kicked = false;
		function at(p) {
			// a smooth dip: down to the snow at the middle, back up after
			var x = x0 + (x1 - x0) * p;
			var lo = p < 0.5 ? y0 + (Y.GROUND - y0) * Math.sin(p * Math.PI) : y1 + (Y.GROUND - y1) * Math.sin(p * Math.PI);
			return { x: x, y: lo };
		}
		return {
			start: function (c) {
				api.claim(c, null);
				dur = Math.abs(x1 - x0) / 115;
				c.face = x1 > x0 ? 1 : -1;
			},
			run: function (c, t) {
				var p = Math.min(1, t / dur);
				var pt = at(p);
				c.x = pt.x;
				c.y = pt.y;
				// the path follows the talons; lift the body-anchored frames to match
				if (p < 0.32) c.frame = 'glide';
				else if (p < 0.56) c.frame = 'pounce'; // talons reaching for the snow
				else c.frame = FLAPS[Math.floor(t / 0.07) % FLAPS.length];
				c.hopY = c.frame === 'pounce' ? 0 : -LIFT;
				if (!kicked && p >= 0.5) {
					kicked = true;
					for (var i = 0; i < 6; i++) {
						api.particle({
							x: c.x + c.face * rand(6, 14), y: Y.GROUND - 1, vx: rand(-15, 15), vy: rand(-30, -12),
							color: Y.isWinter() ? '#e9eef7' : '#8a9a6a', floor: Y.GROUND, life: rand(0.4, 0.7)
						});
					}
				}
				if (p >= 1) { c.hopY = 0; c.y -= LIFT; }
				return p >= 1;
			}
		};
	}

	function swoop(c, api) {
		// away from the oak, over open snow: to the left from the feeder's side
		// of it, to the right over the pond
		var scene = Y.sceneOf(c.x), open = HUNT_X[scene], y1 = rand(10, 50), gx, x1;
		if (scene === 0) {
			gx = rand(open[0], Math.max(open[0], c.x - 70));
			x1 = gx - rand(70, 130);
		} else {
			gx = rand(Math.min(open[1], c.x + 70), open[1]);
			x1 = gx + rand(60, 100);
		}
		c.push(api.pose('bob_l', 0.22), api.pose('bob_r', 0.22), api.pose('perch', 0.3),
			snatch(c.x, c.y, x1, y1, api));
	}

	// A mouse this owl could take: out in the open on the ground (not behind
	// the garden's plants), in the same scene, and far enough off for a proper
	// glide.
	function canTake(c, m) {
		return !m.gone && !m.leaving && !m.hidden && !m.pole && !m.doorX && m.landed && m.y === Y.GROUND &&
			Y.sceneOf(m.x) === Y.sceneOf(c.x) && Math.abs(m.x - c.x) >= 45 && m.x < Y.W + Y.BED_X - 8;
	}

	function mice(api) {
		return api.critters().filter(function (m) { return m.def.code === 'mouse' && !m.gone; });
	}

	// Dive at the mouse, which freezes (or bolts, if it gets away), then carry
	// it off over the yard, or come up with empty talons. Like snatch(), the
	// path follows the talons, and the body frames are lifted to match.
	function take(m, gotAway, api) {
		var x0, y0, gx, dir, dive, caught, x1, y1, off = false;
		return {
			start: function (c) {
				off = !canTake(c, m); // it moved while the owl was sizing it up
				if (off) return;
				api.claim(c, null);
				x0 = c.x; y0 = c.y; gx = m.x;
				dir = gx > x0 ? 1 : -1;
				dive = Math.max(0.8, Math.sqrt((gx - x0) * (gx - x0) + (Y.GROUND - y0) * (Y.GROUND - y0)) / 125);
				c.face = dir;
				m.clear();
				m.prey = true; // so it doesn't run from the swoop
				m.push(api.pose('freeze', dive + 1));
			},
			run: function (c, t) {
				if (off) return true;
				var p = Math.min(1, t / dive);
				// body frames sit 12 px back from the reaching talons
				var back = 12 * Math.min(1, p * 3) * dir;
				if (t < dive) {
					if (gotAway && p > 0.75 && m.prey) { m.prey = false; api.scare(m); }
					var reach = p > 0.6;
					c.frame = reach ? 'pounce' : 'glide';
					c.x = x0 + (gx - x0) * p - (reach ? 0 : back);
					c.y = y0 + (Y.GROUND - y0) * Math.sin(p * Math.PI / 2);
					c.hopY = reach ? 0 : -LIFT;
					return false;
				}
				if (caught === undefined) {
					caught = m.prey && !m.gone && !m.leaving;
					if (caught) {
						m.hidden = true;
						api.gone(m);
						c.carrying = true;
						c.leaving = true;
					}
					x1 = caught ? (dir > 0 ? Y.WW + 40 : -40) : gx + dir * 110;
					y1 = rand(8, 28);
					for (var i = 0; i < 6; i++) {
						api.particle({
							x: gx + rand(-6, 6), y: Y.GROUND - 1, vx: rand(-15, 15), vy: rand(-30, -12),
							color: Y.isWinter() ? '#e9eef7' : '#8a9a6a', floor: Y.GROUND, life: rand(0.4, 0.7)
						});
					}
				}
				var u = t - dive, gone = Math.min(Math.abs(x1 - gx), u * (caught ? 90 : 105));
				c.y = Y.GROUND + (y1 - Y.GROUND) * Y.ease(gone / 110);
				if (u < 0.12) {
					c.frame = 'pounce';
					c.x = gx + dir * gone;
					c.hopY = 0;
				} else {
					c.frame = FLAPS[Math.floor(t / 0.07) % FLAPS.length];
					c.x = gx + dir * (gone - 12);
					c.hopY = -LIFT;
				}
				if (gone < Math.abs(x1 - gx)) return false;
				c.hopY = 0;
				c.y -= LIFT;
				if (caught) api.gone(c);
				return true;
			}
		};
	}

	function goAfter(c, m, gotAway, api) {
		c.push(api.pose(m.x < c.x ? 'look_l' : 'look_r', 0.5), api.pose('bob_l', 0.22), api.pose('bob_r', 0.22),
			api.pose('bob_l', 0.22), api.pose('perch', 0.2), take(m, gotAway, api));
	}

	// The "Owl catches a mouse" event picked a mouse: get to a branch in its
	// scene, watch it, and go as soon as it's in the open.
	function stalk(c, api) {
		var m = c.quarry;
		if (Y.sceneOf(c.x) !== Y.sceneOf(m.x) && m.landed) {
			var spots = api.freeSpots(function (s) { return Y.onTree(s) && Y.sceneOf(s.x) === Y.sceneOf(m.x); });
			if (spots.length) { c.push(api.fly(pick(spots)), api.faceTo(1)); return; }
		}
		if (canTake(c, m)) goAfter(c, m, false, api);
		else c.push(api.pose(m.x < c.x ? 'look_l' : 'look_r', 0.4), api.pose('perch', 0.3));
	}

	// The mouse, hanging from the talons (under the body, so the wings pass in front).
	function drawCatch(ctx, c, box, api) {
		var def = c.carrying && api.species('mouse');
		if (!def) return;
		// the mouse frame's corner: under the talons, or under the body in flight
		var reaching = c.frame === 'pounce', a = c.def.anchor[c.frame];
		var x = a[0] - (reaching ? 13 : 17), y = a[1] + (reaching ? -17 : 3);
		ctx.save();
		ctx.translate(c.face < 0 ? box.x + c.def.w : box.x, box.y);
		if (c.face < 0) ctx.scale(-1, 1);
		ctx.drawImage(def.sprite.image, def.frames.indexOf('slip') * def.w, 0, def.w, def.h, x, y, def.w, def.h);
		ctx.restore();
	}

	// Mobbed by chickadees at dawn (events/mob.js): settle on the low branch,
	// doze, then glare and look back and forth faster as the scolding grows,
	// and finally give up and fly off to the left.
	function mobbed(c, api) {
		var m = c.mob;
		if (m.leave) {
			c.mob = null;
			c.leaving = true;
			c.push(api.pose('perch', 0.2),
				api.call(function (b) { b.y -= LIFT; b.frame = 'flap_up'; }), // from the talons to the body
				api.fly(null, -40, rand(-10, 15), { frames: FLAPS, speed: 85 }),
				api.call(api.gone));
			return;
		}
		if (!m.ready) {
			var seat = SPOTS.branch2;
			if (c.spot !== 'branch2' || Math.abs(c.x - seat.x) > 1 || Math.abs(c.y - seat.y) > 1) c.push(api.fly('branch2'));
			c.push(api.faceTo(1), api.pose('perch', 0.4), api.call(function () { m.ready = true; }));
			return;
		}
		var level = m.ev.level;
		if (level <= 2) {
			c.push(api.pose('sleepy', rand(1.2, 2.4)), api.pose('blink', 0.22), api.pose(pick(['look_l', 'look_r']), rand(0.7, 1.3)), api.pose('perch', 0.4));
		} else if (level === 3) {
			c.push(api.pose(pick(['look_l', 'look_r']), rand(0.5, 0.9)));
			for (var i = 0; i < 3; i++) c.push(api.pose('bob_l', 0.2), api.pose('bob_r', 0.2));
			c.push(api.pose('blink', 0.22), api.pose('perch', 0.3));
		} else {
			for (var j = 0; j < 3; j++) c.push(api.pose('look_l', 0.35), api.pose('look_r', 0.35));
			c.push(api.pose('perch', 0.25));
		}
	}

	// Coughs up a pellet: side on, queasy, leans out, and out it pops.
	var pelletArt = WIB.art ? WIB.art('ghow-pellet.png') : null;

	function cough(c, api) {
		var seat = c.spot && SPOTS[c.spot];
		if (!seat || seat.kind !== 'branch' || seat.roof || Y.sceneOf(seat.x) !== 0) {
			// over the lawn, not the pond
			var spots = api.freeSpots(function (s) { return Y.onTree(s) && Y.sceneOf(s.x) === 0; });
			if (!spots.length) { c.push(api.pose('perch', 1)); return; }
			c.push(api.fly(pick(spots)), api.faceTo(1), api.pose('perch', rand(1, 2)));
			return;
		}
		c.cough = false;
		c.push(api.pose('perch', 0.6), api.faceTo(c.x > Y.OX + 220 ? -1 : 1), // clear of the trunk
			api.pose('side', 1), api.pose('side_blink', 0.2), api.pose('side', 0.7),
			api.pose('queasy', 1), api.pose('side', 0.35), api.pose('queasy', 0.8),
			api.pose('lean', 0.6), api.pose('gape', 0.35), api.pose('lean', 0.35), api.pose('gape', 0.55), api.pose('pellet', 0.45),
			api.call(function (b) {
				WIB.drop({
					art: pelletArt, w: 10, h: 8, x: b.x + b.face * 23, y: b.y - 25,
					falling: [0, 1], every: 0.12, atRest: 2, life: 90
				});
			}),
			api.pose('spit', 0.6), api.pose('phew', 1.2), api.pose('side', 0.8), api.pose('side_blink', 0.2), api.pose('side', 1),
			api.faceTo(1), api.pose('perch', 1));
	}

	function decide(c, api) {
		if (c.mob) {
			mobbed(c, api);
			return;
		}
		if (!c.landed) {
			c.landed = true;
			if (goBranch(c, api)) return;
			api.leave(c);
			return;
		}

		var onBranch = c.spot && SPOTS[c.spot].kind === 'branch';
		if (!onBranch) {
			// back from a hunt: up to the oak again, or off into the night
			c.visits--;
			if (c.visits > 0 && goBranch(c, api)) return;
			api.leave(c);
			return;
		}

		if (c.quarry) { stalk(c, api); return; }
		if (c.cough) { cough(c, api); return; }
		var open = mice(api).filter(function (m) { return canTake(c, m); });
		if (open.length && chance(0.05)) { goAfter(c, pick(open), chance(0.35), api); return; }

		var r = Math.random();
		var hootOdds = courting() ? 0.35 : 0.15;
		if (r < hootOdds) hoot(c, api);
		else if (r < hootOdds + 0.25) lookAround(c, api);
		else if (r < hootOdds + 0.37) bob(c, api);
		else if (r < hootOdds + 0.42) hunt(c, api);
		else if (r < hootOdds + 0.50) swoop(c, api);
		else rest(c, api);
	}

	WIB.addSpecies({
		code: 'ghow',
		name: 'Great Horned Owl',
		url: 'https://www.inaturalist.org/taxa/20044-Bubo-virginianus',
		sheet: 'ghow.png',
		w: 56, h: 54, // the owl is 40 px tall; wide frames for the spread wings
		frames: ['perch', 'blink', 'sleepy', 'look_l', 'look_r', 'back', 'bob_l', 'bob_r', 'hoot_a', 'hoot_b', 'puff',
			'flap_up', 'flap_down', 'glide', 'pounce', 'mantle',
			'tuck',
			// side on, coughing up a pellet
			'side', 'side_blink', 'queasy', 'lean', 'gape', 'pellet', 'spit', 'phew'],
		// perched frames stand on their talons; flight frames hang from the body;
		// pounce lands on its outstretched talons; mantle sits on the snow
		anchor: {
			perch: [28, 52], blink: [28, 52], sleepy: [28, 52], look_l: [28, 52], look_r: [28, 52], back: [28, 52],
			bob_l: [28, 52], bob_r: [28, 52], hoot_a: [28, 52], hoot_b: [28, 52], puff: [28, 52],
			flap_up: [28, 46], flap_down: [28, 13], glide: [28, 46], pounce: [46, 46], mantle: [28, 52],
			tuck: [28, 46],
			side: [27, 52], side_blink: [27, 52], queasy: [27, 52], phew: [27, 52],
			lean: [20, 52], gape: [20, 52], pellet: [20, 52], spit: [20, 52]
		},
		kit: 'flier',
		fearless: true,
		flight: {
			frames: FLAPS,
			glide: 'pounce', // talons out for the landing
			speed: 75,
			landFrame: function (kind) { return kind === 'branch' ? 'perch' : 'pounce'; }
		},
		// after dark (and the last of dusk), one at a time
		when: { times: ['dusk', 'night'], weight: 1, max: 1 },
		init: function (c) {
			c.frame = 'glide';
			c.landed = false;
			c.visits = Math.floor(rand(2, 4));
		},
		decide: decide,
		drawUnder: drawCatch,
		drawExtra: drawAnswer,
		still: function (api, make) {
			if (Y.timeOfDay() !== 'night') return [];
			var a = make();
			a.x = SPOTS.branch2.x; a.y = SPOTS.branch2.y; a.frame = Y.isWinter() ? 'puff' : 'perch'; a.face = 1;
			return [a];
		}
	});

	WIB.addEvent({
		name: 'Owl catches a mouse',
		critter: 'ghow',
		when: { times: ['night'] },
		every: [480, 1200],
		start: function () { return { t: 0 }; },
		update: function (s, dt, api) {
			s.t += dt;
			var owlDef = api.species('ghow'), mouseDef = api.species('mouse');
			var over = s.t > 60 || !Y.isNight() || !owlDef || !mouseDef || (s.owl && (s.owl.gone || s.owl.carrying));
			if (over) {
				if (s.owl) s.owl.quarry = null;
				return true;
			}
			// use whoever is here already, or call them in
			if (!s.owl || s.owl.leaving) {
				s.owl = api.critters().filter(function (c) { return c.def === owlDef && !c.leaving && !c.gone && !c.mob; })[0];
				if (!s.owl && api.countOf(owlDef) < api.maxOf(owlDef)) s.owl = api.spawn(owlDef);
			}
			if (!s.mouse || s.mouse.gone || s.mouse.leaving) {
				// one in the scene on screen, by the feeder or by the pond, if at all possible
				var about = mice(api).filter(function (m) { return !m.leaving; });
				s.mouse = about.filter(function (m) { return Y.sceneOf(m.x) === Y.view.scene; })[0];
				if (!s.mouse && api.countOf(mouseDef) < api.maxOf(mouseDef)) s.mouse = api.spawn(mouseDef);
				if (!s.mouse) s.mouse = about[0];
			}
			if (s.owl) s.owl.quarry = s.mouse || null;
			if (s.mouse) {
				s.mouse.visits = Math.max(s.mouse.visits, 2); // don't wander off yet
				s.mouse.bold = true; // out in the open
			}
			return false;
		}
	});

	WIB.addEvent({
		name: 'Owl coughs up a pellet',
		critter: 'ghow',
		scene: 0,
		when: { times: ['dusk', 'night'] },
		every: [900, 2400],
		start: function (api) {
			var def = api.species('ghow');
			if (!def) return {};
			var c = api.critters().filter(function (o) { return o.def === def && !o.leaving && !o.gone; })[0];
			if (!c && api.countOf(def) < api.maxOf(def)) c = api.spawn(def);
			if (c) {
				c.cough = true;
				c.visits = Math.max(c.visits, 2);
			}
			return {};
		},
		update: function () { return true; }
	});
})();
