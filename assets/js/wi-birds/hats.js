/*
 * WI Birds: hats for the holidays.
 *
 * Chickadees wear Santa hats from December 23 to 30 and party hats on
 * December 31 and January 1. The guests at the New Year's party
 * (events/party.js) wear party hats too. The snowman's hats are bigger, and
 * in scenery.js.
 *
 * A critter that can wear one has a brim in its species file: where the hat
 * sits in each frame, as [its left end, its upper row, upside down?] in sprite
 * pixels. A frame that isn't in there shows no hat.
 */
(function () {
	'use strict';

	var WIB = window.WIBirds;
	if (!WIB || !WIB.yard) return;
	var Y = WIB.yard;

	// Facing right. brim: which row goes on the brim's upper row, and left: which
	// column on its left end; above: rows over the head; crown: how much higher
	// a crown has to sit, and lean: how far to the left when it faces right or left.
	var SANTA = {
		// the tip flopping back; the two white rows are the brim
		rows: [
			'.....ooo....',
			'...oorrRoo..',
			'..orrrrrrRo.',
			'.oorrrrrrrro',
			'oWWoWWWWWWWW',
			'oWWowwwwwwww',
			'.oo.........'
		],
		colors: { o: '#6e0f18', r: '#c8202c', R: '#e8505a', W: '#ffffff', w: '#cfd8e2' },
		brim: 4, left: 4, above: 4, crown: 3, lean: [2, -1]
	};
	var PARTY = {
		rows: [
			'...yy...',
			'...yy...',
			'..oAAo..',
			'..oBBo..',
			'.oAAAAo.',
			'.oBBBBo.',
			'oAAAAAAo'
		],
		colors: { o: '#1c1a22', y: '#fff3b0' },
		brim: 5, left: 0, above: 6, crown: 6, lean: [0, 0]
	};
	// the stripes, A and B: everybody picks their own
	var STRIPES = [
		['#e0407a', '#ffd23e'], ['#2fa8d8', '#f4f4f4'], ['#7a4fd0', '#5fd68a'],
		['#f08a24', '#fff0b0'], ['#2fb36a', '#f4f4f4'], ['#d8342c', '#7fd8f0']
	];

	// The hat c has on, if any. c.partyHat: a guest at the party.
	function worn(c) {
		if (!c.def.brim) return null;
		var day = Y.specialDay();
		if (c.partyHat || (c.def.dressesUp && day === 'newyear')) return PARTY;
		return c.def.dressesUp && day === 'christmas' ? SANTA : null;
	}

	// box: the corner of its frame
	function draw(ctx, c, box) {
		var hat = worn(c), at = hat && c.def.brim[c.frame];
		if (!at) return;
		if (c.stripes == null) c.stripes = Math.floor(Math.random() * STRIPES.length);
		var stripes = { A: STRIPES[c.stripes][0], B: STRIPES[c.stripes][1] };
		hat.rows.forEach(function (row, j) {
			var y = box.y + at[1] + (at[2] ? hat.brim - j : j - hat.brim);
			for (var i = 0; i < row.length; i++) {
				if (row[i] === '.') continue;
				var x = at[0] - hat.left + i;
				ctx.fillStyle = hat.colors[row[i]] || stripes[row[i]];
				ctx.fillRect(c.face > 0 ? box.x + x : box.x + c.def.w - 1 - x, y, 1, 1);
			}
		});
	}

	WIB.hats = { worn: worn, draw: draw, STRIPES: STRIPES.length };
})();
