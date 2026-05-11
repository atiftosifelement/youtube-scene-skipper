const express = require('express');
const { YoutubeTranscript } = require('youtube-transcript-api');

const app = express();
app.use(express.json());
app.use(express.static('public')); // Serves your index.html

// Helper: Extract YouTube video ID from URL
function extractVideoId(url) {
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
  const match = url.match(regExp);
  return (match && match[2].length === 11) ? match[2] : null;
}

// API Endpoint to process a video and return bad intervals
app.post('/api/process', async (req, res) => {
  const { url } = req.body;
  const videoId = extractVideoId(url);

  if (!videoId) {
    return res.status(400).json({ error: 'Invalid YouTube URL' });
  }

  try {
    // 1. Fetch the transcript
    const transcript = await YoutubeTranscript.fetchTranscript(videoId);

    // 2. Define your parental control criteria (e.g., bad words)
    const badKeywords = ['damn', 'hell', 'bastard', 'bloody', 'stupid', 'idiot', 'fool', 'kill', 'murder']; // Add your list
    const badIntervals = [];

    for (let i = 0; i < transcript.length; i++) {
      const segment = transcript[i];
      const text = segment.text.toLowerCase();

      // Check if this segment contains a bad keyword
      if (badKeywords.some(keyword => text.includes(keyword))) {
        const startTime = segment.offset / 1000; // Convert ms to seconds
        const endTime = startTime + segment.duration;
        badIntervals.push({ start: startTime, end: endTime });
      }
    }

    // 3. Merge overlapping intervals for a cleaner skip
    const mergedIntervals = badIntervals.reduce((acc, curr) => {
      if (acc.length === 0 || curr.start > acc[acc.length-1].end) {
        acc.push(curr);
      } else {
        acc[acc.length-1].end = Math.max(acc[acc.length-1].end, curr.end);
      }
      return acc;
    }, []);

    res.json({ skipIntervals: mergedIntervals });
  } catch (error) {
    console.error('Error fetching transcript:', error);
    res.status(500).json({ error: 'Could not fetch subtitles for this video.' });
  }
});

const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});