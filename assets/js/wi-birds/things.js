/*
 * WI Birds: the parts of the yard that get a line in "Who's around": the bur
 * oak and what grows or gets drilled on it, the garden's plants, the pond's.
 *
 * Each picture is drawn with the same code as the scenery (scenery.js), so it
 * matches the season on screen. WIBirds.yardThings() returns the ones to be
 * seen right now: [{ name, url, note, canvas }].
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.yard) return;
	var Y = WIB.yard;
	var TAXA = 'https://www.inaturalist.org/taxa/';

	// A w x h picture painted by draw(R, ctx) with (left, top) of the drawing
	// at its corner.
	function picture(w, h, left, top, draw) {
		var c = document.createElement('canvas');
		c.width = w;
		c.height = h;
		var ctx = c.getContext('2d');
		ctx.translate(-left, -top);
		draw(Y.painter(ctx), ctx);
		return c;
	}

	// a piece of the oak, as it stands (tree x and yard y of the corner)
	function ofOak(x, y, w, h, extra) {
		return picture(w, h, x, y, function (R, ctx) {
			ctx.drawImage(Y.layers.oak, Y.OX + x, Y.OY + y, w, h, x, y, w, h);
			if (extra) extra(R);
		});
	}

	function wholeOak() {
		var c = document.createElement('canvas');
		c.width = 104;
		c.height = 80;
		c.getContext('2d').drawImage(Y.layers.oak, 220, 0, 219, 168, 0, 0, 104, 80);
		return c;
	}

	// a clump of three stems of a garden plant, down to 22 rows from the top
	function plant(kind, h) {
		var s = Y.season(), tall = s === 'spring' ? Math.floor(h / 3) + 3 : h;
		return picture(28, 22, 0, 172 - tall - 3, function (R) {
			[[6, h - 5, -1], [21, h - 3, 1], [13, h, 1]].forEach(function (p) {
				Y.draw.plant(R, { x: p[0], kind: kind, h: p[1], lean: p[2], gallY: 172 - Math.round(h * 0.4) }, s, s === 'winter');
			});
		});
	}

	function wells(R) {
		for (var i = 0; i < 12; i++) {
			var x = 258 + (i % 4) * 2, y = 60 + Math.floor(i / 4) * 3;
			R(x, y, x, y, '#281c16');
			R(x, y + 1, x, y + 1, i % 5 === 1 && !Y.isWinter() ? '#ecd6aa' : '#aa6034');
		}
	}

	WIB.yardThings = function () {
		var s = Y.season(), winter = s === 'winter', growing = s === 'spring' || s === 'summer', dry = !growing;
		var list = [];
		function add(name, taxon, note, canvas) { list.push({ name: name, url: TAXA + taxon, note: note, canvas: canvas }); }

		add('Bur Oak', '54781-Quercus-macrocarpa', 'Both scenes', wholeOak());
		add('Oak galls', '146964-Disholcaspis-quercusmamma', 'On the oak\u2019s twigs, all year', picture(16, 16, 0, 0, function (R) {
			Y.line(R, 0, 13, 15, 3, '#4a3c30');
			Y.line(R, 0, 14, 15, 4, '#5f4d3e');
			Y.line(R, 9, 7, 12, 13, '#4a3c30');
			Y.draw.oakGall(R, 4, 8);
			Y.draw.oakGall(R, 8, 5);
			Y.draw.oakGall(R, 12, 12);
		}));
		add('Sapsucker wells', '18463-Sphyrapicus-varius', 'In the oak\u2019s bark, drilled by the sapsucker', ofOak(254, 55, 18, 18, wells));
		add('Moss', '311249-Bryophyta', 'At the foot of the oak', ofOak(252, 108, 20, 20));
		if (Y.lateSummer()) add('Dog-day Cicada husk', '751082-Neotibicen', 'On the oak in late summer', ofOak(265, 52, 16, 16));

		if (!winter) add('Oriole nest', '9346-Icterus-galbula', {
			spring: 'Over the pond, one strand of grass at a time', summer: 'Over the pond, with chicks in it'
		}[s] || 'Over the pond, empty now', picture(20, 28, 0, 0, function (R, ctx) {
			R(0, 2, 19, 3, '#685446');
			if (Y.art.nest && Y.art.nest.naturalWidth) ctx.drawImage(Y.art.nest, Y.nest.look * 20, 0, 20, 28, 0, 0, 20, 28);
		}));
		add('Crabapple', '54500-Malus', s === 'spring' ? 'Over the bird bath, in blossom' : 'Over the bird bath, the waxwings\u2019 favorite', picture(36, 22, 21, 33, function (R, ctx) {
			Y.draw.crabapple(R, ctx, winter);
		}));

		add('Purple Coneflower', '48627-Echinacea-purpurea', dry ? 'Garden, gone to seed for the finches' : 'Garden', plant('cone', 30));
		add('Black-eyed Susan', '62741-Rudbeckia-hirta', dry ? 'Garden, gone to seed for the finches' : 'Garden', plant('susan', 26));
		add('Common Milkweed', '47911-Asclepias-syriaca', 'Garden, where monarchs lay their eggs', plant('milk', 36));
		add('Goldenrod', '67808-Solidago-canadensis', 'Garden', plant('gold', 34));
		if (dry) {
			add('Goldenrod gall', '85317-Eurosta-solidaginis', 'On the goldenrod, with a fly grub inside', picture(16, 16, 6, 147, function (R) {
				Y.draw.plant(R, { x: 14, kind: 'gold', h: 34, lean: 1, gallY: 155 }, s, winter);
			}));
		}
		[['Butterfly Milkweed', '47912-Asclepias-tuberosa', 0, 'Garden, a milkweed for the monarchs'],
			['Wild Bergamot', '85320-Monarda-fistulosa', 1, dry ? 'Garden, gone to seed for the finches' : 'Garden, also called bee balm'],
			['Prairie Blazing Star', '48691-Liatris-pycnostachya', 2, dry ? 'Garden, gone to seed for the finches' : 'Garden'],
			['Cup Plant', '81599-Silphium-perfoliatum', 3, 'Garden, its leaves hold rain water'],
			['New England Aster', '117443-Symphyotrichum-novae-angliae', 4, s === 'fall' ? 'Garden, the last nectar of the year' : 'Garden, blooms in fall']
		].forEach(function (p) {
			// the top of the plant in bloom, the whole of it in spring
			add(p[0], p[1], p[3], picture(30, 32, 0, s === 'spring' ? 18 : [16, 9, 6, 0, 11][p[2]], function (R, ctx) { Y.draw.native(ctx, p[2], s, 15, 50); }));
		});
		add('Cardinal Flower', '48038-Lobelia-cardinalis', s === 'summer' ? 'Garden, the hummingbird\u2019s favorite' : 'Garden', picture(14, 20, 7, 154, function (R) {
			Y.draw.cardinal(R, 14, s, winter);
		}));

		add('Cattail', '48685-Typha-latifolia', 'At the edge of the pond', picture(20, 34, 18, 149, function (R) {
			for (var i = 0, x = 20; x < 36; x += 4, i++) Y.draw.cattail(R, x, i, s);
		}));
		if (growing) {
			add('White Water Lily', '51119-Nymphaea-odorata', 'On the pond', picture(16, 10, 2, 5, function (R) {
				R(2, 5, 17, 14, '#40749a');
				Y.draw.lilyPad(R, 9, 10);
				if (s === 'summer') Y.draw.lilyFlower(R, 9, 10);
			}));
		}
		return list;
	};
})();
