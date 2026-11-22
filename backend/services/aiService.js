export const queueMaterialForAI = async (payload) => {
  const serviceUrl = process.env.AI_SERVICE_URL;
  const apiKey = process.env.AI_SERVICE_API_KEY;

  if (!serviceUrl || !apiKey) {
    throw new Error("AI service configuration is missing");
  }

  const response = await fetch(
    `${serviceUrl.replace(/\/+$/, "")}/ai/ingest-material`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-AI-Service-Key": apiKey
      },
      body: JSON.stringify(payload)
    }
  );

  if (!response.ok) {
    const errorDetails = await response.text();
    throw new Error(
      `AI ingestion failed (${response.status}): ${errorDetails.slice(0, 300)}`
    );
  }

  return response.json();
};

export const getAIChatAnswer = async (payload) => {
  const serviceUrl = process.env.AI_SERVICE_URL;
  const apiKey = process.env.AI_SERVICE_API_KEY;

  if (!serviceUrl || !apiKey) {
    throw new Error("AI service configuration is missing");
  }

  const response = await fetch(
    `${serviceUrl.replace(/\/+$/, "")}/ai/chat`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-AI-Service-Key": apiKey
      },
      body: JSON.stringify(payload)
    }
  );

  if (!response.ok) {
    const errorDetails = await response.text();
    throw new Error(
      `AI chat failed (${response.status}): ${errorDetails.slice(0, 300)}`
    );
  }

  return response.json();
};

export const getAIGeneralChatAnswer = async (messages) => {
  const serviceUrl = process.env.AI_SERVICE_URL;
  const apiKey = process.env.AI_SERVICE_API_KEY;

  if (!serviceUrl || !apiKey) {
    throw new Error("AI service configuration is missing");
  }

  const response = await fetch(
    `${serviceUrl.replace(/\/+$/, "")}/ai/general-chat`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-AI-Service-Key": apiKey
      },
      body: JSON.stringify({ messages })
    }
  );

  if (!response.ok) {
    const errorDetails = await response.text();

    throw new Error(
      `General AI chat failed (${response.status}): ${errorDetails.slice(0, 300)}`
    );
  }

  return response.json();
};
