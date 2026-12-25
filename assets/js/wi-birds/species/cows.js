/*
 * WI Birds: the dairy herd on the farm hill behind the garden.
 *
 * Holsteins and a couple of Red Holsteins, spring to fall (they spend the
 * winter in the barn). Mostly they graze; now and then one takes a step or
 * two, looks this way, swishes its tail or lies down. At night they all lie
 * down. They're drawn as part of the hill, faded toward the sky like the rest
 * of it, behind the garden. As residents they don't come and go like the
 * other critters, but they are in the list.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.addAmbience || !WIB.addSpecies) return;
	var Y = WIB.yard;
	var rand = Y.rand, chance = Y.chance;

	var CW = 11, CH = 7;
	var FRAMES = ['stand', 'look', 'swish', 'graze_a', 'graze_b', 'walk_a', 'walk_b', 'lie', 'calf_a', 'calf_b'];
	// scene x and canvas y of the feet, and the atlas row (Holsteins 0 and 1, red 2)
	var HERD = [[229, 150, 0], [244, 151, 1], [260, 149, 2], [212, 158, 0], [223, 160, 1, 'calf'], [242, 160, 1], [257, 159, 0], [271, 156, 2]].map(function (h, i) {
		return { x: Y.W + h[0], home: Y.W + h[0], y: h[1] - Y.OY, row: h[2], calf: !!h[3], face: i % 3 === 1 ? -1 : 1, frame: h[3] ? 'calf_a' : 'graze_a', wait: rand(0, 2), steps: 0 };
	});

	var def = {
		code: 'cows',
		bird: false,
		name: 'Dairy Cows',
		url: 'https://www.inaturalist.org/taxa/74113-Bos-taurus',
		note: 'on the farm hill behind the garden, in the barn for the winter',
		sheet: 'cows.png',
		w: CW, h: CH,
		frames: FRAMES,
		anchor: {},
		when: { seasons: ['spring', 'summer', 'fall'] },
		scene: 1,
		residents: function () { return Y.isWinter() ? [] : HERD; }
	};
	FRAMES.forEach(function (f) { def.anchor[f] = [5, CH]; });
	HERD.forEach(function (cow) { cow.def = def; });
	WIB.addSpecies(def);

	var faded = document.createElement('canvas'), fadedFor = '';

	// the atlas in this hour's haze
	function herdSheet() {
		var time = Y.timeOfDay(), sheet = def.sprite.image;
		if (!def.sprite.alpha) return null; // not here yet
		if (fadedFor === time) return faded;
		fadedFor = time;
		faded.width = sheet.naturalWidth;
		faded.height = sheet.naturalHeight;
		var c = faded.getContext('2d'), bands = Y.SKY[time].bands;
		c.drawImage(sheet, 0, 0);
		c.globalCompositeOperation = 'source-atop';
		c.globalAlpha = time === 'night' ? 0.65 : Y.hillFade;
		c.fillStyle = bands[bands.length - 1];
		c.fillRect(0, 0, faded.width, faded.height);
		return faded;
	}

	function next(cow) {
		if (cow.calf) {
			cow.frame = cow.frame === 'calf_a' ? 'calf_b' : 'calf_a';
			cow.wait = rand(0.8, 3);
			if (chance(0.15)) cow.face = -cow.face;
			return;
		}
		if (Y.isNight()) { cow.frame = 'lie'; cow.wait = 5; return; }
		if (cow.steps > 0) {
			cow.steps--;
			cow.x += cow.face;
			cow.frame = cow.frame === 'walk_a' ? 'walk_b' : 'walk_a';
			cow.wait = 0.45;
			return;
		}
		var r = Math.random();
		if (cow.frame === 'lie' && r < 0.8) { cow.wait = rand(6, 15); return; }
		if (r < 0.72) {
			cow.frame = cow.frame === 'graze_a' ? 'graze_b' : 'graze_a';
			cow.wait = rand(1, 2.4);
		} else if (r < 0.84) {
			// a step or two, never far from its own patch
			if (Math.abs(cow.x - cow.home) > 3) cow.face = cow.x > cow.home ? -1 : 1;
			cow.steps = Math.floor(rand(2, 5));
			cow.wait = 0.2;
		} else if (r < 0.97) {
			cow.frame = r < 0.89 ? 'swish' : r < 0.93 ? 'look' : 'stand';
			cow.wait = cow.frame === 'swish' ? 0.5 : rand(1.5, 3.5);
		} else {
			cow.frame = 'lie';
			cow.wait = rand(10, 25);
		}
	}

	WIB.addAmbience({
		update: function (dt) {
			HERD.forEach(function (cow) {
				cow.wait -= dt;
				if (cow.wait <= 0) next(cow);
			});
		},
		under: function (ctx) {
			var img = Y.isWinter() ? null : herdSheet();
			if (!img) return;
			HERD.forEach(function (cow) {
				var i = FRAMES.indexOf(Y.isNight() && !cow.calf ? 'lie' : cow.frame);
				ctx.save();
				ctx.translate(cow.x, cow.y - CH);
				ctx.scale(cow.face, 1);
				ctx.drawImage(img, i * CW, cow.row * CH, CW, CH, -5, 0, CW, CH);
				ctx.restore();
			});
		}
	});
})();
