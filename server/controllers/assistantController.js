import OpenAI from 'openai';
import { asyncHandler } from '../utils/asyncHandler.js';

// Groq exposes an OpenAI-compatible Chat Completions endpoint.
// The SDK is configured to send requests to Groq; no OpenAI API key is used.
const getGroqClient = () => {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    const error = new Error('AI assistant is not configured. Add GROQ_API_KEY to server/.env and restart the backend.');
    error.statusCode = 503;
    throw error;
  }

  return new OpenAI({
    apiKey,
    baseURL: 'https://api.groq.com/openai/v1',
    timeout: 30_000,
    maxRetries: 1,
  });
};

const normalizePriority = (value) => {
  const priority = String(value || '').toLowerCase();
  return ['low', 'medium', 'high'].includes(priority) ? priority : 'medium';
};

export const generatePlan = asyncHandler(async (req, res) => {
  const prompt = typeof req.body.prompt === 'string' ? req.body.prompt.trim() : '';

  if (!prompt || prompt.length > 3000) {
    return res.status(400).json({ message: 'Enter a project description (maximum 3000 characters).' });
  }

  try {
    const completion = await getGroqClient().chat.completions.create({
      model: process.env.GROQ_MODEL || 'openai/gpt-oss-20b',
      temperature: 0.3,
      max_tokens: 2500,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content: [
            'You are TaskFlow, a practical project planning assistant.',
            'Return only valid JSON with this structure:',
            '{"summary":"short project summary","tasks":[{"title":"task title","description":"clear description","priority":"low|medium|high","estimatedHours":2}]}.',
            'Return between 3 and 12 actionable tasks.',
            'estimatedHours must be a positive number. Do not claim to have created or saved tasks.',
          ].join(' '),
        },
        {
          role: 'user',
          content: `Create a realistic task breakdown for this project: ${prompt}`,
        },
      ],
    });

    const content = completion.choices?.[0]?.message?.content;
    let plan;
    try {
      plan = JSON.parse(content || '{}');
    } catch {
      return res.status(502).json({ message: 'Groq returned an unreadable plan. Please try again.' });
    }

    if (!Array.isArray(plan.tasks) || plan.tasks.length === 0) {
      return res.status(502).json({ message: 'The AI response did not contain a task list. Please try again.' });
    }

    const tasks = plan.tasks.slice(0, 12).map((task) => ({
      title: String(task.title || 'Untitled task').trim().slice(0, 120),
      description: String(task.description || '').trim().slice(0, 1000),
      priority: normalizePriority(task.priority),
      estimatedHours: Math.min(500, Math.max(0.5, Number(task.estimatedHours) || 1)),
    }));

    return res.json({
      provider: 'Groq',
      model: process.env.GROQ_MODEL || 'openai/gpt-oss-20b',
      plan: {
        summary: String(plan.summary || 'Suggested project plan').trim().slice(0, 1000),
        tasks,
      },
    });
  } catch (error) {
    // Keep provider credentials and raw upstream responses out of client messages.
    const status = error.status || error.statusCode;
    if (status === 401) {
      return res.status(502).json({ message: 'Groq rejected the API key. Check GROQ_API_KEY in server/.env.' });
    }
    if (status === 429) {
      return res.status(429).json({ message: 'Groq rate limit or free-tier quota reached. Please wait and try again later.' });
    }
    if (status === 400) {
      return res.status(502).json({ message: 'Groq rejected the selected model or request. Check GROQ_MODEL in server/.env.' });
    }
    if (status === 503) throw error;
    console.error('Groq assistant request failed:', error.message);
    return res.status(502).json({ message: 'The AI service is temporarily unavailable. Please try again.' });
  }
});
