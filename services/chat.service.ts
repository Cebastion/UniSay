import { Message } from "@/interfaces/message.interface";
import axios from "axios";

export class ChatService {
    static async GetMessageById(username: string, messages: Message[]): Promise<Message[]> {
        console.log(username);
        const id = messages.find(m => m.chat.username === username)?.chat.id;
        console.log(id);
        const { data } = await axios.get<Message[]>(`http://localhost:8500/messages/${username}`);
        return data;
    }

    static async FindNameChat(): Promise<string[]> {
        const { data } = await axios.get<string[]>("http://localhost:8500/messages/name");
        return data;
    }
}
