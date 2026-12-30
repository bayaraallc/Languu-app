export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Зөвхөн POST хүсэлт зөвшөөрнө.' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'Сервер дээр GEMINI_API_KEY тохируулаагүй байна.' });
  }

  try {
    const { audioBase64, mimeType } = req.body;
    if (!audioBase64) {
      return res.status(400).json({ error: 'Дууны бичлэг ирээгүй байна.' });
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;

    const payload = {
      contents: [
        {
          parts: [
            {
              text: "Энэ аудио бичлэг дээрх монгол хэлний яриаг яг сонсогдсон чигээр нь, ямар ч тайлбар, илүү үггүйгээр, тоог үгээр эсвэл цифрээр аль болох зөв бичвэр болгож буцаа."
            },
            {
              inline_data: {
                mime_type: mimeType || "audio/webm",
                data: audioBase64
              }
            }
          ]
        }
      ],
      generationConfig: {
        temperature: 0.0
      }
    };

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const data = await response.json();
    if (!response.ok) {
      return res.status(response.status).json({ error: data.error?.message || 'Gemini API алдаа' });
    }

    const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
    return res.status(200).json({ text });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
