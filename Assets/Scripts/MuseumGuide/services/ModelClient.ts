import { OpenAI } from "RemoteServiceGateway.lspkg/HostedExternal/OpenAI";
import { ChatMessage } from "../core/Prompts";

/**
 * Sends chat messages (with images) to a vision model through Snap's Remote
 * Service Gateway (RSG).
 *
 * Setup in Lens Studio:
 *  1. Asset Library → install "Remote Service Gateway".
 *  2. Window → Remote Service Gateway Token → generate a token and paste it into
 *     the RemoteServiceGatewayCredentials component in your scene.
 *
 * This is the only file that knows which provider is used. To switch to Gemini,
 * replace the import and call with the RSG Gemini client and convert the
 * messages; GuideSession does not need to change.
 */
export class ModelClient {
  constructor(private readonly model: string = "gpt-4.1-mini", private readonly temperature: number = 0.2) {}

  async chat(messages: ChatMessage[]): Promise<string> {
    const response = await OpenAI.chatCompletions({
      model: this.model,
      // The RSG types are stricter than our message union; the shape is the same.
      messages: messages as any,
      temperature: this.temperature,
    });
    const content = response?.choices?.[0]?.message?.content;
    if (typeof content !== "string" || content.length === 0) {
      throw new Error("Empty reply from model");
    }
    return content;
  }
}
