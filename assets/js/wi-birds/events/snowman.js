/*
 * WI Birds event: Snacks on the snowman.
 *
 * In winter, a few birds drop in together to eat the seed, popcorn and
 * cranberries the snowman is wearing. They also come for a bite on their own
 * (api.goSnowman in moves.js), and so do squirrels (species/egsq.js).
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addEvent) return;
	var Y = WIB.yard;

	// the snowman melts with the season: nobody stays sitting on thin air
	WIB.addAmbience({
		update: function (dt, api) {
			if (Y.isWinter()) return;
			api.critters().forEach(function (c) { if (c.spot && Y.SPOTS[c.spot].kind === 'snowman') api.scare(c); });
		}
	});

	var DINERS = ['bcch', 'noca', 'deju', 'blja', 'amgo', 'wbnu', 'atsp'], PARTY = 4;

	WIB.addEvent({
		name: 'Snacks on the snowman',
		scene: 0,
		when: { seasons: ['winter'], times: ['dawn', 'day', 'dusk'] },
		every: [240, 600],
		start: function (api) {
			var guests = DINERS.map(api.species).filter(function (def) {
				return def && api.countOf(def) < api.maxOf(def);
			}).sort(function () { return Math.random() - 0.5; }).slice(0, PARTY);
			guests.forEach(function (def, i) {
				if (api.packed()) return;
				var c = api.spawn(def);
				c.push(api.wait(i * Y.rand(0.5, 1.2)));
				api.goSnowman(c, 1);
			});
			return {};
		},
		update: function () { return true; }
	});
})();
