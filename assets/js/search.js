/*
 * The search on /search/. search-index.json has all the field notes, and lunr
 * finds the ones that match. The words are kept in the address (#search=...),
 * so a search can be linked to.
 */
(function () {
	'use strict';

	var input = document.getElementById('search-input');
	var count = document.getElementById('search-count');
	var list = document.getElementById('search-results');
	var notes = [];
	var index = null;

	// The index has each word as it's written as well as its stem: "centralit"
	// is the start of "centrality", but not of its stem, "central".
	function wordAndStem(token) {
		var stem = lunr.stemmer(token.clone());
		return stem.toString() === token.toString() ? token : [token, stem];
	}

	function build() {
		lunr.Pipeline.registerFunction(wordAndStem, 'wordAndStem');
		index = lunr(function () {
			this.pipeline.remove(lunr.stemmer);
			this.pipeline.add(wordAndStem);
			this.ref('id');
			this.field('title', { boost: 10 });
			this.field('excerpt', { boost: 7 });
			this.field('tags', { boost: 5 });
			this.field('content', { boost: 3 });
			notes.forEach(function (note, i) {
				note.id = i;
				this.add(note);
			}, this);
		});
	}

	// Finds whole words and, further down the list, words that start that way,
	// as the search runs while somebody is still typing.
	function find(text) {
		var words = text.toLowerCase().split(lunr.tokenizer.separator).map(function (word) {
			return word.replace(/^\W+|\W+$/g, ''); // what lunr does to the notes' words
		}).filter(Boolean);
		if (!words.length) return [];

		return index.query(function (query) {
			words.forEach(function (word, i) {
				var typing = i === words.length - 1;
				query.term(word, { boost: 10 });
				// "the" isn't in the index, but it may be on its way to "theory"
				if (word.length > 1 && (typing || lunr.stopWordFilter(word))) {
					query.term(word, { wildcard: lunr.Query.wildcard.TRAILING, usePipeline: false });
				}
			});
		});
	}

	function show() {
		var words = input.value.trim();
		list.textContent = '';
		count.textContent = '';
		if (!words || !index) return;

		var found = find(words);
		count.textContent = found.length ? found.length + ' result' + (found.length > 1 ? 's' : '') : 'Nothing found';
		found.forEach(function (result) {
			var note = notes[result.ref];
			var item = list.appendChild(document.createElement('li'));
			var link = item.appendChild(document.createElement('a'));
			link.href = note.url;
			link.innerHTML = note.title; // escaped in search-index.json
			item.appendChild(document.createElement('p')).innerHTML = note.excerpt;
		});
	}

	input.addEventListener('input', function () {
		history.replaceState(null, '', '#search=' + encodeURIComponent(input.value));
		show();
	});

	var asked = /^#search=(.*)/.exec(location.hash);
	if (asked) {
		try { input.value = decodeURIComponent(asked[1]); } catch (err) { input.value = asked[1]; }
	}

	fetch(input.dataset.index).then(function (response) { return response.json(); }).then(function (data) {
		notes = data;
		build();
		show();
	});
})();
