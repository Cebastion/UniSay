import { Message } from "@/interfaces/message.interface";
import { ChatService } from "@/services/chat.service";
import { FC } from "react";

interface ChatListProps {
    chats: string[];
    activeChat: string | null;
    onSelect: (chatId: string) => void;
    setMessages: (messages: Message[]) => void;
    Messages: Message[]
}

const ChatList: FC<ChatListProps> = ({ chats, activeChat, onSelect, setMessages, Messages }) => {

    const GetMessageByIdAndActiveChat = async (chat: string) => {
        onSelect(chat)
        const data = await ChatService.GetMessageById(chat, Messages)
        setMessages(data)
    }

    return (
        <div className="w-52 bg-[#141623e6] border-r border-white/10 p-3 flex flex-col gap-2">
            <h2 className="text-white text-lg font-semibold mb-2">Чаты</h2>
            {chats.map(chat => (
                <div
                    key={chat}
                    onClick={() => GetMessageByIdAndActiveChat(chat)}
                    className={`cursor-pointer px-3 py-2 rounded-xl transition 
            ${activeChat === chat
                            ? "bg-blue-600 text-white"
                            : "bg-white/5 text-gray-300 hover:bg-white/10"}`}
                >
                    {chat}
                </div>
            ))}
        </div>
    );
};

export default ChatList;

