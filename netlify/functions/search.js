export async function handler(event) {
  const params = event.queryStringParameters || {};
  const q = (params.q || params.query || '').trim();
  const tab = (params.tab || 'all').toLowerCase();

  if (!q) {
    return {
      statusCode: 400,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Missing query', organic: [], images: [], videos: [] }),
    };
  }

  const apiKey = (process.env.TAVILY_API_KEY || '').trim();
  if (!apiKey) {
    return {
      statusCode: 500,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'TAVILY_API_KEY missing', organic: [], images: [], videos: [] }),
    };
  }

  let query = q;
  if (tab === 'reviews') query = `${q} review pros cons`;
  if (tab === 'images') query = `${q} photos pictures gallery`;
  if (tab === 'videos') query = `${q} video watch clip vimeo dailymotion`;
  if (tab === 'shorts') query = `${q} short video reels tiktok`;

  try {
    const res = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        api_key: apiKey,
        query,
        topic: tab === 'news' ? 'news' : 'general',
        search_depth: 'basic',
        include_images: true,
        include_answer: true,
        max_results: 12,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      return {
        statusCode: res.status,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          error: data.detail || data.error || `Tavily HTTP ${res.status}`,
          organic: [],
          images: [],
          videos: [],
        }),
      };
    }

    const organic = (data.results || []).map((r) => ({
      title: r.title || '',
      link: r.url || '',
      url: r.url || '',
      snippet: r.content || '',
      content: r.content || '',
      thumbnail: r.image || '',
    }));

    const images = (data.images || []).map((img, i) =>
      typeof img === 'string'
        ? { title: `${q} #${i + 1}`, url: img, thumbnail: img }
        : {
            title: img.description || img.title || `${q} #${i + 1}`,
            url: img.url || img.src || '',
            thumbnail: img.url || img.src || '',
          }
    );

    const videoHosts = /(youtube\.com|youtu\.be|vimeo\.com|dailymotion\.com|tiktok\.com|instagram\.com|facebook\.com|twitch\.tv|rumble\.com)/i;
    const videos = organic.filter((item) => tab === 'videos' || tab === 'shorts' || videoHosts.test(item.url));

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ answer: data.answer || '', organic, images, videos }),
    };
  } catch (err) {
    return {
      statusCode: 500,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: err.message || 'Fetch failed', organic: [], images: [], videos: [] }),
    };
  }
}
