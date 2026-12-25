---
layout: post
permalink: 2025/11/docker-setup-waveform-scikit-maad/
title: Basic Docker Setup to show a waveform with scikit-maad
date: 2025-11-22T00:00:00-06:00
excerpt: The basic setup for a Docker container that shows a waveform for an audio file using scikit-maad.
card: waveform
blurb: Turning an audio file into a picture of its sound, with a Python package used in bioacoustics.
blurb_more: The stars are the Great Horned Owls in our backyard.
tags:
  - Python
  - "scikit-maad"
  - Bioacoustics
  - Docker
---
[scikit-maad](https://scikit-maad.github.io/index.html) is a Python package used in the field of bioacoustics to quantitatively analyze acoustic signals. Their site has a number of different examples but it is quite easy to use it in a Docker container allowing us to easily run the code in a containerized environment and exchange our code with other developers.

Our basic directory structure is as follows:
* `app`
	* `app.py`
	* `requirements.txt`
	* `sample.wav` Our audio file
	* `wave.jpg` Our resulting graph
* `dockerfile`
{: .files}

Our **dockerfile** in this case is extremely light since we are installing and running only one Python package.

```docker
FROM python:3.14

# Copy files over
RUN mkdir /app

# Set working directory
WORKDIR /app

# Copy and install Python dependencies
COPY /app/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy application code
COPY /app /app

# Set entry point - for our docker run command
CMD ["python", "app.py"]
```
{: data-label="dockerfile"}

Our **requirements.txt** is equally light:
```
scikit-maad>=1.5.1
```
{: data-label="requirements.txt"}

Finally, this is our **app.py** code:

```python
import matplotlib.pyplot as plt
from maad import sound, util

s, fs = sound.load('./sample.wav')
fig, ax = plt.subplots(1,1)
util.plot_wave(s, fs)
plt.savefig("./waveform.jpg")
print("Saved waveform")
```
{: data-label="app.py"}

To run these:

```console?comments=true
# To build
$ docker build -t scikit-maad-container .

# To execute
$ docker run -v ./app:/app scikit-maad-container
```

Finally, here is the result, a waveform of an audio file of [Great Horned Owls](/assets/posts/2025-11-22-docker-setup-waveform-scikit-maad/sound-1.wav) that I recorded in our backyard.

<figure>
	<img src="/assets/posts/2025-11-22-docker-setup-waveform-scikit-maad/image-1.jpg" alt="Graph of Amplitude over Time of Great Horned Owls" width="1000" height="400">
	<figcaption>
		<a class="button button-sound" href="/assets/posts/2025-11-22-docker-setup-waveform-scikit-maad/sound-1.wav" data-sound>Hear the owls</a>
		Nine seconds, recorded in our backyard
	</figcaption>
</figure>
