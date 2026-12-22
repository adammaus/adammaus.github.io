/*
 * WI Birds species: House Wren (HOWR).
 *
 * A summer bird that moves into the nest box by the pond (garden scene). Sings its long
 * bubbly song from the box roof (or a branch, or the brush pile) with the tail cocked, flicking
 * the tail between bursts. Hops on the lawn near the bath pecking for bugs,
 * picks up a twig, carries it up to the roof, wiggles it about, then squeezes
 * in through the hole and vanishes for a while before popping back out.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var SPOTS = Y.SPOTS;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick;

	// The nest box moves to the garden scene; until it's built the wren
	// sings from the oak and forages on the lawn.
	var HAS_BOX = !!SPOTS.boxRoof;
	var LAWN = HAS_BOX ? Y.FEED[1] : [Y.BATH_X + 16, Y.BATH_X + 100]; // open grass in front of the garden bed
	// bill tip in sprite pixels (facing right), where a carried twig goes in flight
	var BILL = { up: [27, 22], down: [27, 7], glide: [27, 22], tuck: [27, 22] };

	function set(key, val) {
		return { run: function (c) { c[key] = val; return true; } };
	}

	function clampX(x) { return Math.max(LAWN[0], Math.min(LAWN[1], x)); }

	function tailFlicks(c, api, n) {
		var stand = c.stick ? 'carry_stick' : 'perch';
		for (var i = 0; i < n; i++) {
			c.push(api.pose(stand, rand(0.2, 0.5)), api.pose('perch_tail_down', 0.12));
		}
		c.push(api.pose(stand, 0.2));
	}

	function lookAround(c, api) {
		c.push(api.pose('front', rand(0.4, 0.9)));
		var n = Math.floor(rand(1, 4));
		for (var i = 0; i < n; i++) {
			c.push(pick([api.pose('look', rand(0.3, 0.7)), api.pose('blink', 0.12), api.pose('front', rand(0.3, 0.7))]));
		}
		c.push(api.pose('perch', rand(0.2, 0.5)), api.pose('perch_blink', 0.12), api.pose('perch', 0.15));
	}

	// The bubbly song: a fast burst of alternating notes, tail cocked.
	function sing(c, api) {
		var songs = Math.floor(rand(2, 4));
		for (var i = 0; i < songs; i++) {
			c.push(set('song', true));
			var n = Math.floor(rand(6, 12));
			for (var k = 0; k < n; k++) c.push(api.pose(k % 2 ? 'sing_b' : 'sing_a', rand(0.08, 0.14)));
			c.push(set('song', false));
			tailFlicks(c, api, Math.floor(rand(1, 3)));
			c.push(api.pose('perch', rand(0.5, 1.4)));
		}
	}

	// Hop about on the lawn pecking; sometimes come up with a twig.
	function forage(c, api) {
		var x = clampX(rand(LAWN[0], LAWN[1]));
		c.push(api.fly(null, x, Y.GROUND), api.pose('perch', rand(0.2, 0.4)));
		var hops = Math.floor(rand(3, 7));
		for (var i = 0; i < hops; i++) {
			var dx = pick([-1, 1]) * Math.floor(rand(4, 8));
			if (clampX(x + dx) !== x + dx) dx = -dx;
			x += dx;
			c.push(api.hop(dx), api.pose('peck', 0.14), api.pose('perch', rand(0.15, 0.4)));
			if (chance(0.2)) c.push(api.pose('perch_tail_down', 0.12), api.pose('perch', 0.2));
		}
		if (chance(0.6)) {
			c.push(api.pose('peck', 0.2), set('stick', true), api.pose('carry_stick', rand(0.4, 0.8)));
		}
	}

	// Up to the roof with the twig, a wiggle, then in through the hole.
	function nest(c, api) {
		c.push(api.fly('boxRoof'), api.faceTo(pick([-1, 1])));
		var bob = { crouch: 'carry_stick', air: 'carry_stick', stand: 'carry_stick' };
		for (var i = 0; i < 3; i++) {
			c.push(api.pose('carry_stick', rand(0.15, 0.3)), api.hop(0, bob), api.faceTo(i % 2 ? 1 : -1));
		}
		c.push(api.pose('carry_stick', 0.3), api.fly('boxHole'), api.pose('enter', 0.5),
			set('stick', false), set('hidden', true), api.wait(rand(3, 7)),
			set('hidden', false));
		// back out head first: a peek or three from the hole, then out
		var looks = Math.floor(rand(1, 4));
		for (var j = 0; j < looks; j++) c.push(api.pose(pick(['exit_peek', 'exit_peek_front', 'exit_peek_left']), rand(0.4, 0.9)));
		c.push(api.pose('exit_emerge', rand(0.3, 0.5)));
		c.nested = true;
	}

	function decide(c, api) {
		var kind = c.spot ? SPOTS[c.spot].kind : null;

		if (kind === 'boxHole') {
			// out of the hole and up onto the roof (or a branch if the mate is there)
			if (!api.isTaken('boxRoof')) {
				c.push(api.fly('boxRoof'), api.faceTo(-1));
				sing(c, api);
			} else {
				var bs = api.freeSpots(function (s) { return s.kind === 'branch' && !s.roof; });
				if (bs.length) c.push(api.fly(pick(bs)));
				else api.leave(c);
			}
			return;
		}

		if (c.stick) {
			if (HAS_BOX && !api.isTaken('boxRoof') && !api.isTaken('boxHole')) { nest(c, api); return; }
			c.push(api.pose('carry_stick', 0.6), set('stick', false), api.pose('perch', 0.3));
		}

		if (!kind) {
			if (c.y >= Y.GROUND) {
				// on the lawn
				c.visits--;
				if (c.visits <= 0 && chance(0.5)) { api.leave(c); return; }
				if (chance(0.5)) { forage(c, api); return; }
			}
			// just arrived (or done on the lawn): to the box roof or a branch to sing
			if (HAS_BOX && !api.isTaken('boxRoof') && chance(0.7)) c.push(api.fly('boxRoof'), api.faceTo(pick([-1, 1])));
			else {
				var spots = api.freeSpots(function (s) { return (s.kind === 'branch' && !s.roof) || s.kind === 'brush'; });
				if (!spots.length) { forage(c, api); return; }
				c.push(api.fly(pick(spots)), api.faceTo(-1));
			}
			sing(c, api);
			return;
		}

		// singing perch: roof or branch
		c.visits--;
		if (c.visits <= 0) { api.leave(c); return; }
		if (chance(0.3)) lookAround(c, api);
		if (chance(0.7)) forage(c, api);
		else sing(c, api);
	}

	// bubbly notes tumbling off the bill
	function drawSong(ctx, c, box) {
		var x = c.face > 0 ? box.x + 28 : box.x + c.def.w - 29, y = box.y + 11;
		var step = Math.floor(c.t * 12) + (c.frame === 'sing_b' ? 1 : 0);
		ctx.fillStyle = '#ffffff';
		for (var i = 0; i < 3; i++) {
			var nx = x + c.face * (i * 3), ny = y - i * 2 - ((step + i) % 2);
			ctx.fillRect(nx, ny, 1, 1);
			if ((step + i) % 3 === 0) ctx.fillRect(nx + c.face, ny - 1, 1, 1);
		}
	}

	// a twig in the bill while flying
	function drawStick(ctx, c, box) {
		var b = BILL[c.frame];
		if (!b) return;
		var x = c.face > 0 ? box.x + b[0] - 3 : box.x + c.def.w - 1 - b[0] - 3;
		ctx.fillStyle = '#6e5232';
		ctx.fillRect(x, box.y + b[1], 7, 1);
		ctx.fillStyle = '#8a6a44';
		ctx.fillRect(x + 1, box.y + b[1], 2, 1);
	}

	WIB.addSpecies({
		code: 'howr',
		name: 'House Wren',
		url: 'https://www.inaturalist.org/taxa/7562-Troglodytes-aedon',
		sheet: 'howr.png',
		w: 28, h: 28,
		frames: ['front', 'blink', 'look', 'perch', 'perch_tail_down', 'sing_a', 'sing_b', 'hop_crouch', 'hop_air',
			'peck', 'carry_stick', 'enter', 'up', 'down', 'glide', 'tuck',
			'exit_peek', 'exit_peek_front', 'exit_peek_left', 'exit_emerge', // head-first exit from the box
			'perch_blink'],
		anchor: {
			front: [14, 28], blink: [14, 28], look: [14, 28], perch: [16, 28], perch_tail_down: [16, 28],
			sing_a: [16, 28], sing_b: [16, 28], hop_crouch: [16, 28], hop_air: [16, 25], peck: [16, 28],
			carry_stick: [16, 28], enter: [14, 28], up: [14, 26], down: [14, 11], glide: [14, 26], tuck: [14, 26],
			exit_peek: [14, 28], exit_peek_front: [14, 28], exit_peek_left: [14, 28], exit_emerge: [14, 28],
			perch_blink: [16, 28]
		},
		kit: 'flier',
		flight: {
			frames: ['up', 'down'],
			speed: 130, // quick and fairly straight
			glide: 'glide',
			landFrame: function (kind) { return kind === 'boxHole' ? 'enter' : 'perch'; }
		},
		// nests here in late spring and summer, dawn to dusk
		when: { seasons: ['spring', 'summer'], times: ['dawn', 'day', 'dusk'], weight: 1.2, max: 2 },
		init: function (c) {
			c.frame = 'up';
			c.song = false;
			c.stick = false;
			c.hidden = false;
			c.visits = Math.floor(rand(3, 6));
		},
		onFlush: function (c) { c.song = false; c.stick = false; },
		decide: decide,
		drawExtra: function (ctx, c, box) {
			if (c.song && (c.frame === 'sing_a' || c.frame === 'sing_b')) drawSong(ctx, c, box);
			if (c.stick) drawStick(ctx, c, box);
		},
		still: function (api, make) {
			var a = make();
			var s = SPOTS.boxRoof || SPOTS.branch2;
			a.x = s.x; a.y = s.y; a.frame = 'sing_a'; a.face = -1;
			return [a];
		}
	});
})();
