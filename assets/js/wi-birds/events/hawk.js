/*
 * WI Birds event: a Cooper's Hawk (COHA) passes over.
 *
 * Only its shadow is seen, sweeping across the yard; every bird bolts and
 * the yard stays empty for a little while. Daytime only, every few minutes
 * at most. The coyote and the cat can reuse the same flush.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addEvent) return;
	var Y = WIB.yard;

	WIB.addEvent({
		name: 'Hawk flyover',
		critter: 'coha',
		when: { times: ['day'] },
		every: [240, 720], // seconds between passes
		start: function () {
			var dir = Math.random() < 0.5 ? 1 : -1, left = Y.view.scene * Y.W; // over the scene on screen
			return { dir: dir, left: left, x: left + (dir > 0 ? -40 : Y.W + 40), scared: false };
		},
		update: function (s, dt, api) {
			s.x += s.dir * 130 * dt;
			if (!s.scared && s.x > s.left + 10 && s.x < s.left + Y.W - 10) {
				s.scared = true;
				api.flush();
			}
			return s.dir > 0 ? s.x > s.left + Y.W + 40 : s.x < s.left - 40;
		},
		draw: function (ctx, s) {
			// a soft hawk-shaped shadow on the grass: body, swept wings, tail
			var x = Math.round(s.x), y = Y.GROUND + 6;
			ctx.fillStyle = 'rgba(20, 30, 20, 0.28)';
			ctx.fillRect(x - 7, y, 14, 3); // body
			ctx.fillRect(x - 18, y, 36, 1); // wings
			ctx.fillRect(x - 14, y + 1, 28, 1);
			ctx.fillRect(x + s.dir * 7, y + 1, 3, 1); // head
			ctx.fillRect(x - s.dir * 12, y + 1, 5, 2); // long tail
		}
	});
})();
