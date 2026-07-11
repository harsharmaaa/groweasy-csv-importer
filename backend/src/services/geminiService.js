import { GoogleGenerativeAI } from '@google/generative-ai';
import dotenv from 'dotenv';

dotenv.config();

const apiKey = process.env.GEMINI_API_KEY;

let genAI;
if (apiKey) {
  genAI = new GoogleGenerativeAI(apiKey);
} else {
  console.warn("WARNING: GEMINI_API_KEY is not defined in environment variables. Gemini service will run in mock mode.");
}

const systemInstruction = `
You are an expert CRM data mapping assistant.
Your task is to take a batch of raw records from a CSV (with arbitrary column names and structure) and map their fields to the fixed GrowEasy CRM Schema.

GrowEasy CRM Target Schema:
- created_at: Lead creation date. Convert to a parseable JavaScript date string (e.g., ISO 8601). If missing, default to the current timestamp.
- name: Full name of the lead. Combine first/last names if split.
- email: Primary email.
- country_code: Country code (e.g., "+91"). Extract this from the phone number or country if possible.
- mobile_without_country_code: Mobile number without country code.
- company: Company name.
- city: City.
- state: State.
- country: Country.
- lead_owner: Lead owner.
- crm_status: Lead status. 
- crm_note: General notes.
- data_source: Lead source.
- possession_time: Property possession time.
- description: Additional description.

CRITICAL MAPPING RULES:
1. The 'crm_status' MUST be exactly one of the following: GOOD_LEAD_FOLLOW_UP, DID_NOT_CONNECT, BAD_LEAD, SALE_DONE.
2. The 'data_source' MUST be exactly one of the following: leads_on_demand, meridian_tower, eden_park, varah_swamy, sarjapur_plots. If there is no confident match in the source data, leave this as a blank string "".
3. If a record has multiple emails or mobile numbers, use the FIRST one for the 'email' and 'mobile_without_country_code' fields respectively. You MUST append all remaining extra emails and extra phone numbers into the 'crm_note' field.
4. Put any other useful information, remarks, or comments from the raw record into 'crm_note' if it does not fit another target field.
5. If a record has NEITHER an email NOR a mobile number, you MUST flag it as skipped by setting "is_skipped": true and providing a "skip_reason".
6. Return strict JSON matching the required schema. Ensure string escaping is valid.
`;

const responseSchema = {
  type: "ARRAY",
  description: "List of mapped CRM records matching the input records",
  items: {
    type: "OBJECT",
    properties: {
      originalRowIndex: { 
        type: "INTEGER", 
        description: "Index of the record in the input batch array (0-based)" 
      },
      is_skipped: { 
        type: "BOOLEAN", 
        description: "Set to true if the record has neither an email nor a mobile number." 
      },
      skip_reason: { 
        type: "STRING", 
        description: "Reason for skipping, e.g., 'Missing both email and mobile'." 
      },
      created_at: { type: "STRING" },
      name: { type: "STRING" },
      email: { type: "STRING" },
      country_code: { type: "STRING" },
      mobile_without_country_code: { type: "STRING" },
      company: { type: "STRING" },
      city: { type: "STRING" },
      state: { type: "STRING" },
      country: { type: "STRING" },
      lead_owner: { type: "STRING" },
      crm_status: { 
        type: "STRING", 
        enum: ["GOOD_LEAD_FOLLOW_UP", "DID_NOT_CONNECT", "BAD_LEAD", "SALE_DONE"]
      },
      crm_note: { type: "STRING" },
      data_source: { 
        type: "STRING", 
        enum: ["leads_on_demand", "meridian_tower", "eden_park", "varah_swamy", "sarjapur_plots", ""]
      },
      possession_time: { type: "STRING" },
      description: { type: "STRING" }
    },
    required: ["originalRowIndex", "is_skipped"]
  }
};

const delay = ms => new Promise(res => setTimeout(res, ms));

/**
 * Maps a batch of raw records to the GrowEasy CRM schema using Google Gemini.
 * Includes a single retry on failure.
 * @param {Array<Object>} records - Batch of raw CSV records.
 * @returns {Promise<Array<Object>>} - Mapped CRM records.
 */
export async function mapRecordsWithGemini(records) {
  if (!genAI) {
    console.warn("Mocking LLM processing as GEMINI_API_KEY is missing...");
    return mockMapRecords(records);
  }

  const modelName = 'gemini-1.5-flash';
  const prompt = `Map these raw CSV rows into the target CRM schema:\n\n${JSON.stringify(records, null, 2)}`;
  
  const model = genAI.getGenerativeModel({
    model: modelName,
    systemInstruction: systemInstruction
  });

  let attempt = 0;
  const maxAttempts = 2; // 1 initial + 1 retry

  while (attempt < maxAttempts) {
    try {
      const response = await model.generateContent({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: responseSchema,
        }
      });

      const text = response.response.text();
      const mappedBatch = JSON.parse(text);
      return mappedBatch;
    } catch (error) {
      attempt++;
      console.error(`Gemini API error during mapping (Attempt ${attempt}):`, error);
      if (attempt >= maxAttempts) {
        throw error;
      }
      console.log(`Waiting 2 seconds before retrying batch...`);
      await delay(2000);
    }
  }
}

/**
 * Fallback local mock mapper to simulate LLM.
 */
function mockMapRecords(records) {
  const crmStatuses = ["GOOD_LEAD_FOLLOW_UP", "DID_NOT_CONNECT", "BAD_LEAD", "SALE_DONE"];
  const dataSources = ["leads_on_demand", "meridian_tower", "eden_park", "varah_swamy", "sarjapur_plots", ""];

  return records.map((record, index) => {
    let name = '';
    let email = '';
    let phone = '';
    let notes = [];

    for (const [key, val] of Object.entries(record)) {
      const lowerKey = key.toLowerCase();
      const valStr = String(val || '').trim();
      if (!valStr) continue;

      if (lowerKey.includes('name')) {
        name = name ? `${name} ${valStr}` : valStr;
      } else if (lowerKey.includes('email') || valStr.includes('@')) {
        if (!email) email = valStr;
        else notes.push(`Extra email: ${valStr}`);
      } else if (lowerKey.includes('phone') || lowerKey.includes('mobile') || lowerKey.includes('contact') || /^\+?\d{7,15}$/.test(valStr)) {
        if (!phone) phone = valStr;
        else notes.push(`Extra phone: ${valStr}`);
      } else {
        notes.push(`${key}: ${valStr}`);
      }
    }

    if (!email && !phone) {
       return {
          originalRowIndex: index,
          is_skipped: true,
          skip_reason: "Missing both email and mobile number"
       };
    }

    let country_code = '+91';
    let mobile_without_country_code = phone;
    if (phone.startsWith('+')) {
      const match = phone.match(/^(\+\d{1,3})(.*)$/);
      if (match) {
        country_code = match[1];
        mobile_without_country_code = match[2].replace(/[-.\s()]/g, '');
      }
    }

    return {
      originalRowIndex: index,
      is_skipped: false,
      created_at: new Date().toISOString(),
      name: name || 'Unknown Name',
      email: email || '',
      country_code,
      mobile_without_country_code,
      crm_status: crmStatuses[index % crmStatuses.length],
      crm_note: notes.join('; '),
      data_source: dataSources[index % dataSources.length],
      possession_time: '',
      description: 'Mock parsed lead'
    };
  });
}
