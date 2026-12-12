export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const { utterance, topWord } = req.body
  if (!utterance || !topWord) {
    return res.status(400).json({ error: 'Missing utterance or topWord' })
  }

  const segmentPrompt = `You are modeling how a pre-linguistic infant segments child-directed speech. Given this utterance: "${utterance}" - identify 4-5 word candidates most likely acquired first. For each: word, score (1-10), reason. Respond ONLY with valid JSON array. No preamble, no markdown: [{"word":"ball","score":9,"reason":"Short concrete noun"}]`

  const caregiverPrompt = `You are a caregiver using motherese with a baby focused on "${topWord}" from: "${utterance}". Write 1-2 sentences reinforcing that word warmly. ONLY the caregiver words, no labels, no quotes.`

  const askClaude = async (prompt) => {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-sonnet-5-5',
        max_tokens: 2000,
        messages: [{ role: 'user', content: prompt }]
      })
    })

    const data = await response.json()
    if (data.error) throw new Error(data.error.message)

    const block = data.content.find(b => b.type === 'text')
    if (!block) throw new Error('No text in API response')
    return block.text.trim()
  }

  try {
    const [segText, caregiverResponse] = await Promise.all([
      askClaude(segmentPrompt),
      askClaude(caregiverPrompt)
    ])

    const segments = JSON.parse(segText.replace(/```json|```/g, '').trim())

    return res.status(200).json({ segments, caregiverResponse })
  } catch (err) {
    console.error(err)
    return res.status(500).json({ error: 'API call failed', detail: err.message })
  }
}
