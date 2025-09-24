"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import ChatList from "./ChatList";
import Chat from "./Chat";
import { io } from "socket.io-client";
import { Message } from "@/interfaces/message.interface";
import { ChatService } from "@/services/chat.service";



export default function ChatApp() {
    const [chats, setChats] = useState<string[]>([]);
    const [activeChat, setActiveChat] = useState<string | null>(null);
    const [messages, setMessages] = useState<Message[]>([]);
    const [ID, setID] = useState(0);

    const FindNameChat = async () => {
        const data = await ChatService.FindNameChat();
        setChats(data);
    }

    useLayoutEffect(() => {
        FindNameChat();
    }, [])

    useEffect(() => {
        const socket = io("http://localhost:8500/chat", { transports: ["websocket"] });

        socket.on("connect", () => console.log("Connected!", socket.id));

        socket.on("events", (data: Message) => {
            // Обновляем список чатов
            setChats(prev => prev.includes(data.chat.username) ? prev : [...prev, data.chat.username]);

           // Обновляем ID (если нужно для отправки)
            setID(data.chat.id);

            // Добавляем новое сообщение
            setMessages(prev => {
                if (prev.some(m => m.sender === data.sender && m.text === data.text)) return prev;
                return [...prev, data];
            });
        });

        return () => {
            socket.close();
        };
    }, []);

    return (
        <div className="w-full h-dvh flex bg-[#0f111a] text-white">
            <ChatList chats={chats} activeChat={activeChat} onSelect={setActiveChat} setMessages={setMessages} Messages={messages} />
            {activeChat ? (
                <Chat
                    userId={activeChat}
                    messages={messages.filter(m => m.chat.username === activeChat)}
                    sendMessage={(text: string, socket: any) => {
                        const msg: Message = {
                            chat: { id: ID, username: activeChat },
                            text,
                            sender: 'support'
                        };
                        setMessages(prev => [...prev, msg]);
                        socket.emit("events", msg);
                    }}
                />
            ) : (
                <div className="flex-1 flex items-center justify-center text-gray-500">
                    Выберите чат
                </div>
            )}
        </div>
    );
}

