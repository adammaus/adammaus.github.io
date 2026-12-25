---
layout: page
title: Search Field Notes
permalink: search/
scene: notes
section: notes
---
<div class="search">
	<label for="search-input">Search for</label>
	<input type="search" id="search-input" data-index="{{ "/search-index.json" | relative_url }}" placeholder="Docker, chickadees, chaos…" autocomplete="off">
	<p id="search-count" class="search-count" role="status"></p>
	<ul id="search-results" class="search-results"></ul>
</div>

<script src="https://unpkg.com/lunr@2.3.9/lunr.js" defer></script>
<script src="{{ "/assets/js/search.js" | relative_url }}" defer></script>
