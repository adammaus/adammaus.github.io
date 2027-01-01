/*
 * WI Birds: moves that several critters share.
 *
 * They go into the api that engine.js hands to the species and event files,
 * next to pose, fly, hop and the rest. Loads after engine.js and before the
 * species.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds, api = WIB && WIB.api;
	if (!api) return;
	var Y = WIB.yard;
	var rand = Y.rand, pick = Y.pick;

	var CLIMB_TOP = 30; // highest point on the trunk a woodpecker climbs to, short of the crown (yard y)

	// colors of the flecks that fly
	api.BARK = ['#6b5a44', '#4f4232', '#8a7458'];
	api.SUET = ['#d9c27a', '#c9ad5c'];

	// Task: change something about the critter itself.
	api.set = function (key, val) {
		return { run: function (c) { c[key] = val; return true; } };
	};

	// Queues one of a critter's acts, the likelier the higher its weight:
	// [[weight, fn(c, api)], ...].
	api.doOne = function (c, acts) {
		var r = Math.random() * acts.reduce(function (sum, a) { return sum + a[0]; }, 0);
		for (var i = 0; i < acts.length; i++) {
			r -= acts[i][0];
			if (r <= 0) { acts[i][1](c, api); return; }
		}
	};

	// Queues a flight to one of these spots, whichever. False if there are none,
	// so that a critter can think of something else to do.
	api.flyToOne = function (c, spots) {
		if (!spots.length) return false;
		c.push(api.fly(pick(spots)));
		return true;
	};

	// Brings up to n more of its kind in with c, as long as the yard has room for
	// them (spare: and for so many others after them). settle(f, i) tells each
	// friend f its plans.
	api.bringFriends = function (c, n, settle, spare) {
		for (var i = 0; i < n && api.countOf(c.def) < api.maxOf(c.def) && !api.full(spare); i++) {
			var f = api.spawn(c.def);
			settle(f, i);
			f.x = c.x - rand(8, 30);
			f.y = c.y + rand(-10, 10);
		}
	};

	// Task: n bits of snow or old leaves fly up behind its feet.
	api.kickUp = function (n) {
		return api.call(function (c) {
			for (var i = 0; i < n; i++) {
				api.particle({
					x: c.x - c.face * rand(3, 8), y: Y.GROUND - 1, vx: -c.face * rand(10, 30), vy: rand(-28, -12),
					color: Y.isWinter() ? '#ffffff' : pick(['#8a6a44', '#6e5a3a', '#a68a5c']),
					floor: Y.GROUND - 1, life: rand(0.3, 0.6)
				});
			}
		});
	};

	// Three things juncos and sparrows do on the ground.

	// Queues n pecks, head up in between.
	api.pecks = function (c, n) {
		for (var i = 0; i < n; i++) c.push(api.pose('peck', 0.14), api.pose('perch', rand(0.12, 0.35)));
	};

	// Queues a hop forward and two kicks back with both feet.
	api.doubleScratch = function (c, dir) {
		c.push(api.hop(dir * 3), api.pose('scratch', 0.12), api.kickUp(3), api.pose('perch', 0.06),
			api.pose('scratch', 0.12), api.kickUp(3), api.pose('perch', rand(0.15, 0.3)));
	};

	// Queues a good look around, facing us. idle: the frame between the looks,
	// front or puff.
	api.lookAround = function (c, idle) {
		c.push(api.pose(idle, rand(0.4, 1)));
		for (var i = 0, n = Math.floor(rand(1, 4)); i < n; i++) {
			c.push(pick([api.pose('look_l', rand(0.3, 0.7)), api.pose('look_r', rand(0.3, 0.7)),
				api.pose('blink', 0.12), api.pose(idle, rand(0.3, 0.8))]));
		}
		c.push(api.pose('perch', rand(0.2, 0.5)), api.pose('perch_blink', 0.12), api.pose('perch', 0.15));
	};

	// Somebody to play a part in a scene: one of the kind that is here already
	// and passes the test, or a new one if there's room for it.
	api.cast = function (def, test) {
		if (!def) return null;
		var here = api.critters().filter(function (c) { return c.def === def && !c.gone && !c.leaving && (!test || test(c)); });
		if (here.length) return here[0];
		return api.countOf(def) < api.maxOf(def) ? api.spawn(def) : null;
	};

	// Queues a while upside down under the limb it sits on (a spot with an
	// under), back up on top after.
	api.hangUnder = function (c, secs) {
		var top = Y.SPOTS[c.spot].y, under = Y.SPOTS[c.spot].under;
		c.push(api.pose('hop_crouch', 0.12), api.set('y', under), api.pose('hang', secs),
			api.set('y', top), api.pose('hop_crouch', 0.12), api.pose('perch', rand(0.3, 0.7)));
	};

	// Task: n flecks (of bark, unless told) fly off the bill of a bird clinging
	// to something upright. dx, dy: where its bill is, from its feet.
	api.chips = function (n, colors, dx, dy) {
		return api.call(function (c) {
			for (var i = 0; i < n; i++) {
				api.particle({
					x: c.x + c.face * (dx || 0) - c.face * rand(0, 2), y: c.y - (dy || rand(8, 11)),
					vx: -c.face * rand(8, 22), vy: rand(-18, -4),
					color: pick(colors || api.BARK), floor: Y.GROUND - 1, life: rand(0.5, 1)
				});
			}
		});
	};

	// Task: shuffle up to the suet cage. A woodpecker's or nuthatch's feet sit
	// further back than a chickadee's, which the spots are measured for.
	api.upToCage = function () {
		return api.call(function (c) { c.x = Y.SPOTS[c.spot].x + 2 * c.face; });
	};

	// Queues so many pecks at the suet, clinging to the cage; strike is the
	// frame with the bill in it.
	api.peckSuet = function (c, pecks, strike, billUp) {
		c.push(api.upToCage());
		for (var i = 0; i < pecks; i++) {
			c.push(api.pose('cling', rand(0.2, 0.5)), api.pose('cling_back', 0.1), api.pose(strike, 0.1), api.chips(1, api.SUET, 0, billUp));
		}
	};

	// Queues a climb up the oak in so many stretches; atStop() queues what it
	// does after each one.
	api.upTrunk = function (c, stretches, atStop) {
		var y = c.y;
		for (var i = 0; i < stretches; i++) {
			var dy = Math.min(rand(6, 14), y - CLIMB_TOP);
			if (dy >= 3) {
				c.push(api.climb(-dy, ['cling', 'hitch'], 3), api.pose('cling', rand(0.2, 0.5)));
				y -= dy;
			}
			atStop();
		}
	};

	// Queues a snack off the snowman, with odds of 0 to 1 that c fancies one:
	// seed from its hat, the scarf's popcorn and cranberries from its arms, or
	// what fell at its feet. For birds with perch and peck frames; only with
	// the snowman on screen, so that nobody misses it.
	var SNACKS = ['#e3c27a', '#3a2a1a', '#fff3cf', '#c8202c'];
	api.goSnowman = function (c, odds) {
		if (!Y.isWinter() || Y.view.scene !== 0 || !Y.chance(odds)) return false;
		var spots = api.freeSpots('snowman');
		if (!spots.length) return false;
		var spot = pick(spots);
		api.claim(c, spot);
		c.visits--;
		c.push(api.fly(spot), api.pose('perch', rand(0.3, 0.7)));
		for (var i = 0, n = Math.floor(rand(4, 9)); i < n; i++) {
			c.push(api.pose('peck', rand(0.14, 0.2)), api.call(function (b) {
				api.particle({
					x: b.x + b.face * rand(7, 12), y: b.y - rand(3, 6), vx: b.face * rand(-4, 12), vy: rand(-14, -4),
					color: pick(SNACKS), floor: Y.GROUND - 1, life: rand(0.8, 1.6)
				});
			}), api.pose('perch', rand(0.2, 0.7)));
		}
		return true;
	};

	// Queues the way into the brush pile through a doorway (Y.DOORWAY.right or
	// left), from the lawn right in front of it: head and shoulders in, a wriggle with its rump sticking out,
	// and through. o: near, half and in, how far its middle (c.x) is from the
	// doorway's near side when it sniffs at it, is stuck and is out of sight;
	// sniff, stuck (two frames) and crawl, the frames for each.
	api.squeezeIn = function (c, doorway, o) {
		function at(far) { return doorway.jamb + far * doorway.out; }
		function creep(from, to, frame, secs) {
			return { run: function (b, t) {
				var p = Math.min(1, t / secs);
				b.frame = frame;
				b.x = at(from + (to - from) * p);
				return p >= 1;
			} };
		}
		c.push(api.call(function (b) {
			api.intoBrush(b, doorway);
			b.x = at(o.near);
			b.face = -doorway.out;
			b.hopY = 0;
		}), api.pose(o.sniff, rand(0.4, 0.9)), creep(o.near, o.half, o.stuck[0], 0.35));
		for (var i = 0, n = Math.floor(rand(3, 6)); i < n; i++) {
			c.push(api.pose(o.stuck[1], 0.13), api.set('x', at(o.half - 2)), api.pose(o.stuck[0], 0.13), api.set('x', at(o.half)));
		}
		c.push(api.pose(o.stuck[0], rand(0.3, 0.6)), creep(o.half, o.in, o.crawl, 0.55), api.call(api.gone));
	};

	// Little ones in single file behind c, each keeping up with the one in
	// front: to be called with every update. gaps: how far the first and the
	// others stay behind (px); speed: px a second.
	api.followOn = function (c, young, gaps, speed, dt) {
		var x = c.x;
		young.forEach(function (g, i) {
			var dx = x - g.x, far = Math.abs(dx) - gaps[i ? 1 : 0];
			g.moving = far > 0.5;
			if (g.moving) {
				g.x += (dx > 0 ? 1 : -1) * Math.min(far, speed * dt);
				g.face = dx > 0 ? 1 : -1;
				g.t += dt;
			}
			x = g.x;
		});
		c.tail = x; // the end of the line, see behindBed in engine.js
	};

	// One frame straight from a species' atlas, for whatever isn't a critter of
	// its own: goslings, poults, birds far off. alpha and row can be left out.
	api.drawFrame = function (ctx, def, frame, x, y, face, alpha, row) {
		var w = def.w, h = def.h, i = def.frames.indexOf(frame), a = def.anchor[frame];
		ctx.save();
		ctx.globalAlpha = alpha || 1;
		ctx.translate(Math.round(x), Math.round(y));
		ctx.scale(face, 1);
		ctx.drawImage(api.pictureOf(def), i * w, (row || 0) * h, w, h, -a[0], -a[1], w, h);
		ctx.restore();
	};

	// For drawExtra: where pixel x of a critter's frame is in the yard, whichever
	// way it's facing. box: the corner of the frame.
	api.frameX = function (c, box, x) {
		return c.face > 0 ? box.x + x : box.x + c.def.w - 1 - x;
	};

	// Task: take a spot just before hopping over to it: the bath's water from
	// its rim ('bathIn'), or the rim again after. If another bird got there
	// first, the rest of the plan is dropped and the critter thinks again.
	api.take = function (spot) {
		return api.call(function (c) {
			if (api.isTaken(spot) && c.spot !== spot) c.clear();
			else api.claim(c, spot);
		});
	};

	// For drawExtra: a bather sits in the bird bath, so the basin's front and
	// the water go back over its belly. half: how far the water reaches to
	// either side of it; glint: the width of the ripple moving across.
	api.drawBathWater = function (ctx, c, half, glint) {
		var bx = Y.BATH_X, rim = Y.BATH_RIM, x = Math.round(c.x);
		ctx.drawImage(api.scenery, bx - 18, Y.OY + rim + 1, 37, 6, bx - 18, rim + 1, 37, 6);
		ctx.fillStyle = '#5fa8d8';
		ctx.fillRect(bx - 16, rim, 33, 1);
		ctx.fillRect(x - half, rim - 1, half * 2 + 1, 1);
		ctx.fillStyle = '#a9dcf5';
		ctx.fillRect(x - glint * 2 + (Math.floor(c.t * 8) % (glint + 1)), rim - 1, glint, 1);
	};
})();
