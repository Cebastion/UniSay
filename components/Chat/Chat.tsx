import { Message } from "@/interfaces/message.interface";
import { FC, useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";

interface ChatProps {
    userId: string;
    messages: Message[];
    sendMessage: (text: string, socket: any) => void;
}

const Chat: FC<ChatProps> = ({ userId, messages, sendMessage }) => {
    const [input, setInput] = useState("");
    const messagesEndRef = useRef<HTMLDivElement | null>(null);
    const [socket, setSocket] = useState<any>(null);

    useEffect(() => {
        const s = io("http://localhost:8500/chat", { transports: ["websocket"] });
        setSocket(s);
        return () => s.close();
    }, []);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages]);

    const handleSend = () => {
        if (!input.trim() || !socket) return;
        sendMessage(input, socket);
        setInput("");
    };

    return (
        <div className="flex flex-col flex-1 bg-[#1E1E1E] max-w-[650px]">
            <div className="p-3 border-b border-white/10 text-white font-semibold">
                Чат с {userId}
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
                {messages.map((m, idx) => (
                    <div
                        key={idx}
                        className={`px-3 py-2 rounded-2xl shadow break-words whitespace-pre-wrap max-w-[75%]
                            ${m.sender === 'support'
                                ? "bg-blue-600 text-white self-end ml-auto"
                                : "bg-white/10 text-gray-200 self-start"}`}
                    >
                        {m.text}
                    </div>
                ))}
                <div ref={messagesEndRef} />
            </div>

            <div className="p-3 border-t border-white/10 flex gap-2">
                <input
                    type="text"
                    value={input}
                    onChange={e => setInput(e.target.value)}
                    onKeyDown={e => e.key === "Enter" && handleSend()}
                    placeholder="Введите сообщение..."
                    className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white focus:outline-none"
                />
                <button
                    onClick={handleSend}
                    className="bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded-xl text-white transition"
                >
                    ➤
                </button>
            </div>
        </div>
    );
};

export default Chat;

