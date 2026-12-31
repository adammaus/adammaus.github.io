/*
 * WI Birds event: Santa's sleigh, pulled by Canada Geese.
 *
 * Crosses the night sky from December 23 through December 30, over whichever
 * scene is on screen, and passes behind the oak. Two pairs of geese and one
 * out in front whose bill glows red.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addEvent) return;
	var Y = WIB.yard;
	var rand = Y.rand, chance = Y.chance, pick = Y.pick;

	// sleigh.png: the sleigh, then a goose with its wings up, level and down
	var CELL = { w: 46, h: 32 }, BEAT = [1, 2, 3, 2];
	// Everything flies to the right from here on, and is mirrored to go left.
	// Where each goose is, from the sleigh's corner: the far side of the team
	// first, so that the near side passes in front.
	var TEAM = [{ x: 56, y: -7, far: true }, { x: 84, y: -7, far: true }, { x: 50, y: 1 }, { x: 78, y: 1 }, { x: 108, y: -3, leads: true }];
	var COLLAR = [17, 16], BILL = [24, 16], HANDS = [31, 14]; // in their cells
	var LENGTH = 134, SPEED = 42; // px, px a second
	var art = null; // loaded the first time it's needed

	function start() {
		art = art || WIB.art('sleigh.png');
		var dir = pick([-1, 1]), left = Y.view.scene * Y.W;
		return {
			dir: dir, left: left, t: 0, dust: [], due: 0,
			x: dir > 0 ? left - LENGTH : left + Y.W + LENGTH, // the sleigh's back end
			y: rand(-26, -16),
			beats: TEAM.map(function () { return rand(0, 0.12); })
		};
	}

	function height(s) { return s.y + Math.sin(s.t * 0.8) * 4; }

	function update(s, dt) {
		s.t += dt;
		s.x += s.dir * SPEED * dt;
		// sparkles left hanging in the air behind it
		s.due -= dt;
		if (s.due <= 0) {
			s.due = 0.05;
			s.dust.push({ x: s.x + s.dir * rand(-2, 8), y: height(s) + rand(12, 30), vy: rand(1, 5), life: rand(0.8, 2.2), gold: chance(0.6) });
		}
		s.dust.forEach(function (d) { d.life -= dt; d.y += d.vy * dt; });
		s.dust = s.dust.filter(function (d) { return d.life > 0; });
		return s.dir > 0 ? s.x > s.left + Y.W + 40 : s.x < s.left - 40;
	}

	// a slack line from a to b, a pixel at a time
	function rein(ctx, a, b) {
		var n = Math.max(1, Math.abs(b[0] - a[0]));
		for (var i = 0; i <= n; i++) {
			var p = i / n;
			ctx.fillRect(Math.round(a[0] + (b[0] - a[0]) * p), Math.round(a[1] + (b[1] - a[1]) * p + Math.sin(Math.PI * p) * 1.5), 1, 1);
		}
	}

	function draw(ctx, s) {
		if (!art || !art.complete || !art.naturalWidth) return;
		s.dust.forEach(function (d) {
			ctx.globalAlpha = Math.min(1, d.life) * (0.5 + 0.5 * Math.sin(d.life * 14));
			ctx.fillStyle = d.gold ? '#ffd86a' : '#ffffff';
			ctx.fillRect(Math.round(d.x), Math.round(d.y), 1, 1);
		});
		ctx.save();
		ctx.globalAlpha = 1;
		ctx.translate(Math.round(s.x), Math.round(height(s)));
		ctx.scale(s.dir, 1);
		var geese = TEAM.map(function (g, i) {
			return {
				x: g.x + Math.round(Math.sin(s.t * 0.9 + i * 2)), y: g.y + Math.round(Math.sin(s.t * 1.6 + i * 1.3)),
				cell: BEAT[Math.floor((s.t + s.beats[i]) / 0.12) % BEAT.length], far: g.far, leads: g.leads
			};
		});
		function collar(g) { return [g.x + COLLAR[0], g.y + COLLAR[1]]; }
		function side(far) {
			var pair = geese.filter(function (g) { return !g.leads && !g.far === !far; });
			ctx.fillStyle = far ? '#7d5a22' : '#c9922e';
			rein(ctx, HANDS, collar(pair[0]));
			rein(ctx, collar(pair[0]), collar(pair[1]));
			rein(ctx, collar(pair[1]), collar(geese[geese.length - 1]));
			pair.forEach(goose);
		}
		function goose(g) { ctx.drawImage(art, g.cell * CELL.w, 0, CELL.w, CELL.h, g.x, g.y, CELL.w, CELL.h); }
		side(true);
		side(false);
		var lead = geese[geese.length - 1];
		goose(lead);
		var bx = lead.x + BILL[0], by = lead.y + BILL[1] - (lead.cell === 3 ? 1 : 0);
		ctx.fillStyle = '#ff4030';
		ctx.globalAlpha = 0.22 + 0.1 * Math.sin(s.t * 5);
		ctx.fillRect(bx - 2, by - 1, 5, 3);
		ctx.fillRect(bx - 1, by - 2, 3, 5);
		ctx.globalAlpha = 1;
		ctx.fillRect(bx, by, 1, 1);
		ctx.drawImage(art, 0, 0, CELL.w, CELL.h, 0, 0, CELL.w, CELL.h);
		ctx.restore();
	}

	WIB.addEvent({
		name: 'Santa\u2019s sleigh',
		behindOak: true,
		when: { times: ['night'], day: 'christmas' },
		every: [60, 180],
		start: start,
		update: update,
		draw: draw
	});
})();
