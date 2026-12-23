exports.handler = async (event) => {
  const headers = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*'
  };

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers, body: '' };
  }

  const apiKey = process.env.TAVILY_API_KEY;
  if (!apiKey) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: 'TAVILY_API_KEY is not set in Netlify.' })
    };
  }

  const params = event.queryStringParameters || {};
  const q = (params.q || '').trim();
  const tab = (params.tab || 'all').toLowerCase();

  if (!q) {
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ organic: [], news: [], videos: [] })
    };
  }

  let query = q;
  let topic = 'general';

  if (tab === 'reviews') {
    query = `${q} review OR reviews OR reddit OR youtube`;
  } else if (tab === 'news') {
    topic = 'news';
  } else if (tab === 'videos') {
    query = `${q} site:youtube.com/watch OR site:vimeo.com OR video`;
  } else if (tab === 'shorts') {
    query = `${q} site:youtube.com/shorts`;
  }

  try {
    const response = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        query,
        topic,
        search_depth: 'basic',
        max_results: 10
      })
    });

    if (!response.ok) {
      const details = await response.text();
      return {
        statusCode: response.status,
        headers,
        body: JSON.stringify({ error: 'Tavily request failed', details })
      };
    }

    const data = await response.json();
    const mapped = (data.results || []).map((item) => ({
      title: item.title || '',
      link: item.url || '',
      snippet: item.content || '',
      date: item.published_date || ''
    }));

    const payload = { organic: [], news: [], videos: [] };
    if (tab === 'news') {
      payload.news = mapped;
    } else if (tab === 'videos' || tab === 'shorts') {
      payload.videos = mapped;
    } else {
      payload.organic = mapped;
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify(payload)
    };
  } catch {
    return {
      statusCode: 502,
      headers,
      body: JSON.stringify({ error: 'Unable to reach Tavily API' })
    };
  }
};
