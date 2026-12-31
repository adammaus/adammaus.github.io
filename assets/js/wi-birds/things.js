/*
 * WI Birds: the parts of the yard that have a name: the bur oak and what
 * grows or gets drilled on it, the garden's plants, the pond's.
 *
 * WIBirds.yardThings() returns the ones to be seen right now, for "Who's
 * around": [{ name, url, note, canvas, paint, behind }].
 *   canvas: its picture, drawn with the same code as the scenery (scenery.js),
 *           so it matches the season on screen
 *   paint(R, ctx): draws it where it is in the yard
 *   behind: the others stand in front of it
 *
 * WIBirds.thingAt(x, y) returns the name of the one at that place, or null,
 * for the name tag under the pointer.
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

	// ------------------------------------------- where they are in the yard
	// Painters for paint(): in canvas coordinates of the whole world.

	// a layer of the scenery, or a box of it
	function layer(name, x, y, w, h) {
		return function (R, ctx) {
			if (w) ctx.drawImage(Y.layers[name], x, y, w, h, x, y, w, h);
			else ctx.drawImage(Y.layers[name], 0, 0);
		};
	}
	// something of the oak's, in tree coordinates
	function onOak(draw) {
		return function (R, ctx) { ctx.translate(Y.OX, Y.OY); draw(R, ctx); };
	}
	// something in the garden or the pond, in scene x
	function inGarden(draw) {
		return function (R, ctx) { ctx.translate(Y.W, 0); draw(R, ctx); };
	}
	// every one of a kind in the garden bed
	function allOf(kind) {
		return inGarden(function (R) {
			Y.GARDEN.forEach(function (pl) { if (pl.kind === kind) Y.draw.plant(R, pl, Y.season(), Y.isWinter()); });
		});
	}
	function patch(R, spot, dy) { R(spot.x, spot.y + dy, spot.x + 6, spot.y + dy + 8, '#aa6034'); }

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
		function add(name, taxon, note, canvas, paint) { list.push({ name: name, url: TAXA + taxon, note: note, canvas: canvas, paint: paint }); }

		add('Bur Oak', '54781-Quercus-macrocarpa', 'Both scenes', wholeOak(), layer('oak'));
		add('Oak galls', '146964-Disholcaspis-quercusmamma', 'On the oak\u2019s twigs, all year', picture(16, 16, 0, 0, function (R) {
			Y.line(R, 0, 13, 15, 3, '#4a3c30');
			Y.line(R, 0, 14, 15, 4, '#5f4d3e');
			Y.line(R, 9, 7, 12, 13, '#4a3c30');
			Y.draw.oakGall(R, 4, 8);
			Y.draw.oakGall(R, 8, 5);
			Y.draw.oakGall(R, 12, 12);
		}), onOak(function (R) { Y.GALLS.forEach(function (g) { Y.draw.oakGall(R, g[0], g[1]); }); }));
		add('Sapsucker wells', '18463-Sphyrapicus-varius', 'In the oak\u2019s bark, drilled by the sapsucker', ofOak(254, 55, 18, 18, wells), function (R, ctx) {
			ctx.translate(0, Y.OY);
			patch(R, Y.SPOTS.sapWells, -4);
			if (dry) patch(R, Y.SPOTS.sapWells, 28); // fall's, below the knot hole
		});
		add('Moss', '311249-Bryophyta', 'At the foot of the oak', ofOak(252, 108, 20, 20), layer('oak', Y.OX + 236, Y.OY + Y.GROUND - 12, 80, 12));
		if (Y.lateSummer()) add('Dog-day Cicada husk', '751082-Neotibicen', 'On the oak in late summer', ofOak(265, 52, 16, 16), onOak(function (R) {
			R(270, 56, 276, 64, '#c88a3a');
		}));

		if (Y.nest.up && !winter) add('Oriole nest', '9346-Icterus-galbula', {
			spring: 'Over the pond, one strand of grass at a time', summer: 'Over the pond, with chicks in it'
		}[s] || 'Over the pond, empty now', picture(20, 28, 0, 0, function (R, ctx) {
			R(0, 2, 19, 3, '#685446');
			if (Y.art.nest && Y.art.nest.naturalWidth) ctx.drawImage(Y.art.nest, Y.nest.look * 20, 0, 20, 28, 0, 0, 20, 28);
		}), function (R, ctx) {
			if (Y.art.nest && Y.art.nest.naturalWidth) ctx.drawImage(Y.art.nest, 40, 0, 20, 28, Y.nest.x, Y.nest.y, 20, 28); // all of it, woven or not
		});
		add('Crabapple', '54500-Malus', s === 'spring' ? 'Over the bird bath, in blossom' : 'Over the bird bath, the waxwings\u2019 favorite', picture(36, 22, 21, 33, function (R, ctx) {
			Y.draw.crabapple(R, ctx, winter);
		}), function (R, ctx) {
			ctx.translate(0, Y.OY);
			Y.draw.crabapple(R, ctx, winter);
		});

		add('Purple Coneflower', '48627-Echinacea-purpurea', dry ? 'Garden, gone to seed for the finches' : 'Garden', plant('cone', 30), allOf('cone'));
		add('Black-eyed Susan', '62741-Rudbeckia-hirta', dry ? 'Garden, gone to seed for the finches' : 'Garden', plant('susan', 26), allOf('susan'));
		add('Common Milkweed', '47911-Asclepias-syriaca', 'Garden, where monarchs lay their eggs', plant('milk', 36), allOf('milk'));
		add('Goldenrod', '67808-Solidago-canadensis', 'Garden', plant('gold', 34), allOf('gold'));
		if (dry) {
			add('Goldenrod gall', '85317-Eurosta-solidaginis', 'On the goldenrod, with a fly grub inside', picture(16, 16, 6, 147, function (R) {
				Y.draw.plant(R, { x: 14, kind: 'gold', h: 34, lean: 1, gallY: 155 }, s, winter);
			}), inGarden(function (R) {
				Y.GARDEN.forEach(function (pl) { if (pl.kind === 'gold') R(pl.x - 2, pl.gallY - 2, pl.x + 2, pl.gallY + 2, '#8c7048'); });
			}));
		}
		[['Butterfly Milkweed', '47912-Asclepias-tuberosa', 0, 'Garden, a milkweed for the monarchs'],
			['Wild Bergamot', '85320-Monarda-fistulosa', 1, dry ? 'Garden, gone to seed for the finches' : 'Garden, also called bee balm'],
			['Prairie Blazing Star', '48691-Liatris-pycnostachya', 2, dry ? 'Garden, gone to seed for the finches' : 'Garden'],
			['Cup Plant', '81599-Silphium-perfoliatum', 3, 'Garden, its leaves hold rain water'],
			['New England Aster', '117443-Symphyotrichum-novae-angliae', 4, s === 'fall' ? 'Garden, the last nectar of the year' : 'Garden, blooms in fall']
		].forEach(function (p) {
			// the top of the plant in bloom, the whole of it in spring
			add(p[0], p[1], p[3], picture(30, 32, 0, s === 'spring' ? 18 : [16, 9, 6, 0, 11][p[2]], function (R, ctx) { Y.draw.native(ctx, p[2], s, 15, 50); }), inGarden(function (R, ctx) {
				Y.NATIVES.forEach(function (n) { if (n.row === p[2]) Y.draw.native(ctx, n.row, s, n.x, 173); });
			}));
			list[list.length - 1].behind = true; // the other plants stand in front of these
		});
		add('Cardinal Flower', '48038-Lobelia-cardinalis', s === 'summer' ? 'Garden, the hummingbird\u2019s favorite' : 'Garden', picture(14, 20, 7, 154, function (R) {
			Y.draw.cardinal(R, 14, s, winter);
		}), inGarden(function (R) { Y.CARDINAL_X.forEach(function (x) { Y.draw.cardinal(R, x, s, winter); }); }));

		add('Cattail', '48685-Typha-latifolia', 'At the edge of the pond', picture(20, 34, 18, 149, function (R) {
			for (var i = 0, x = 20; x < 36; x += 4, i++) Y.draw.cattail(R, x, i, s);
		}), layer('reeds'));
		if (growing) {
			add('White Water Lily', '51119-Nymphaea-odorata', 'On the pond', picture(16, 10, 2, 5, function (R) {
				R(2, 5, 17, 14, '#40749a');
				Y.draw.lilyPad(R, 9, 10);
				if (s === 'summer') Y.draw.lilyFlower(R, 9, 10);
			}), inGarden(function (R) { Y.draw.lilies(R, s); }));
		}
		if (WIB.midges && WIB.midges.out()) {
			// thingAt() finds them by itself: they come and go
			add('Midges', '53275-Chironomidae', 'Dancing over the pond and the lawn, until a swallow comes by', picture(20, 20, 0, 0, WIB.midges.picture), function () {});
		}
		return list;
	};

	// ------------------------------------------------- what's at a place

	var REACH = 2; // stems are a pixel wide, so pointing this close counts

	// Every thing painted where it is, each in a color of its own: the red of a
	// pixel is the thing's number in names, counted from 1. Later ones go on top.
	var map = { oak: null, names: [], pixels: null };
	function drawMap() {
		var all = document.createElement('canvas'), one = document.createElement('canvas');
		all.width = one.width = Y.WW;
		all.height = one.height = Y.H;
		var a = all.getContext('2d', { willReadFrequently: true }), o = one.getContext('2d');
		var things = WIB.yardThings();
		map.names = things.map(function (th) { return th.name; });
		function add(th) {
			o.clearRect(0, 0, Y.WW, Y.H);
			o.save();
			th.paint(Y.painter(o), o);
			o.restore();
			o.save();
			o.globalCompositeOperation = 'source-in';
			o.fillStyle = 'rgb(' + (things.indexOf(th) + 1) + ', 0, 0)';
			o.fillRect(0, 0, Y.WW, Y.H);
			o.restore();
			a.drawImage(one, 0, 0);
		}
		things.filter(function (th) { return th.behind; }).forEach(add);
		things.filter(function (th) { return !th.behind; }).forEach(add);
		map.oak = Y.layers.oak;
		map.pixels = a.getImageData(0, 0, Y.WW, Y.H).data;
	}

	// yard coordinates
	WIB.thingAt = function (x, y) {
		if (!Y.layers.oak) return null;
		if (WIB.midges && WIB.midges.at(x, y)) return 'Midges';
		if (map.oak !== Y.layers.oak) drawMap(); // the scenery was drawn again
		for (var reach = 0; reach <= REACH; reach++) {
			for (var dy = -reach; dy <= reach; dy++) {
				for (var dx = -reach; dx <= reach; dx++) {
					if (Math.max(Math.abs(dx), Math.abs(dy)) < reach) continue; // looked there already
					var px = x + dx, py = y + dy + Y.OY;
					if (px < 0 || py < 0 || px >= Y.WW || py >= Y.H) continue;
					var number = map.pixels[(py * Y.WW + px) * 4];
					if (number) return map.names[number - 1];
				}
			}
		}
		return null;
	};
})();
