'use client';

import { useCallback, useEffect, useRef, useState } from "react";
import { SIPService } from "@/services/sip.service";
import { Status } from "@/enums/status.enum";
import { ITime } from "@/interfaces/time.interface";
import ChatApp from "@/components/Chat/ChatApp";

export default function Home() {
    const [phone, setPhone] = useState('');
    const [callState, setCallState] = useState<'idle' | 'outgoing' | 'incoming' | 'active'>('idle');
    const [incomingCaller, setIncomingCaller] = useState<string>('');
    const [status, setStatus] = useState<Status>(Status.WORK);
    const [phones, setPhones] = useState<number[]>(() => {
        if (typeof window !== "undefined") {
            const saved = localStorage.getItem("phones");
            return saved ? JSON.parse(saved) : [];
        }
        return [];
    });
    const [mute, setMute] = useState(false);
    const [time, setTime] = useState<ITime>({ seconds: 0, minutes: 0 });

    const audioRef = useRef<HTMLAudioElement>(null);
    const timerRef = useRef<NodeJS.Timeout | null>(null);

    // Таймер
    const startTimer = () => {
        setTime({ minutes: 0, seconds: 0 });
        if (timerRef.current) clearInterval(timerRef.current);
        timerRef.current = setInterval(() => {
            setTime(prev => {
                if (prev.seconds === 59) {
                    return { minutes: prev.minutes + 1, seconds: 0 };
                }
                return { ...prev, seconds: prev.seconds + 1 };
            });
        }, 1000);
    };

    const stopTimer = () => {
        if (timerRef.current) clearInterval(timerRef.current);
        setTime({ minutes: 0, seconds: 0 });
    };

    // Mute / Unmute
    const toggleMute = () => {
        setMute(prev => {
            const newMute = !prev; SIPService.setMute(newMute); // Переподключаем аудио элемент, если есть входящий звонок 
            if ((callState === 'incoming' || callState === 'active') && audioRef.current) { SIPService.onAudioReady(audioRef.current); } return newMute;
        });
    };

    // Проверка доступа к микрофону
    useEffect(() => {
        navigator.mediaDevices.getUserMedia({ audio: true })
            .then(stream => {
                console.log("🎤 Микрофон доступен", stream);
            })
            .catch(err => {
                console.error("❌ Нет доступа к микрофону", err);
            });
    }, []);

    // Call events
    useEffect(() => {
        SIPService.onIncomingCall((caller) => {
            setIncomingCaller(caller);
            setCallState("incoming");
        });

        SIPService.onHangup(() => {
            setCallState("idle");
            setPhone("");
            stopTimer();
        });
    }, []);

    // сохраняем контакты
    useEffect(() => {
        localStorage.setItem("phones", JSON.stringify(phones));
    }, [phones]);

    const handlePhone = useCallback((e: React.ChangeEvent<HTMLInputElement>) => setPhone(e.target.value), []);
    const pastePhone = (phone: string) => setPhone(phone);

    const startCall = async () => {
        if (!phone.trim()) return;
        setCallState('outgoing');
        setPhones((prev) => [...new Set([...prev, parseInt(phone)])]);
        if (audioRef.current) {
            await SIPService.callOut(phone, audioRef.current);
            await audioRef.current.play().catch(err => console.error("Autoplay error:", err));
        }
        startTimer();
    };

    const acceptCall = async () => {
        const invitation = SIPService.getIncomingInvitation();
        setCallState('active');
        startTimer();
        if (invitation && audioRef.current) {
            await SIPService.callIn(invitation, audioRef.current);
            await audioRef.current.play().catch(err => console.error("Autoplay error:", err));
            setCallState('active');
            startTimer();
        }
    };

    const declineCall = async () => {
        await SIPService.hangUp();
        setCallState('idle');
        stopTimer();
    };

    const endCall = async () => {
        await SIPService.hangUp();
        setCallState('idle');
        stopTimer();
    };

    const handleKeydown = (e: KeyboardEvent) => {
        if (e.key === 'Enter') {
            startCall();
        }
    };

    useEffect(() => {
        document.addEventListener('keydown', handleKeydown);
        return () => {
            document.removeEventListener('keydown', handleKeydown);
        };
    }, []);

    const handleStatusChange = async (newStatus: Status) => {
        setStatus(newStatus);
        await SIPService.ChangeStatus(newStatus);
    };

    return (
        <div className="h-dvh w-full flex gap-5 text-white">
            {/* только один audio */}
            <audio ref={audioRef} autoPlay />

            <ChatApp />

            {/* Панель звонков */}
            <div className="w-full h-dvh flex justify-center items-center">
                {callState === 'idle' && (
                    <div className="flex flex-col items-center gap-1 bg-[#141623e6] border border-white/10 rounded-2xl p-8 shadow-2xl backdrop-blur">
                        <input
                            className="pl-2 pr-2 py-1 w-full mb-3 rounded-xl bg-white/5 border border-white/10 text-white placeholder-gray-400 focus:border-blue-500 focus:outline-none"
                            type="text"
                            value={phone}
                            onChange={handlePhone}
                            placeholder="Введите номер"
                        />
                        <div className="grid grid-cols-3 gap-2">
                            {[...Array(9)].map((_, i) => (
                                <div
                                    onClick={() => setPhone(phone + (i + 1))}
                                    key={i + 1}
                                    className="bg-[#141623e6] border border-white/10 rounded-2xl w-[40px] h-[40px] shadow-xl backdrop-blur 
                                    flex items-center justify-center cursor-pointer 
                                    transition-all duration-200 ease-in-out
                                    hover:bg-[#1f2233] hover:scale-110 hover:shadow-2xl
                                    active:scale-95 active:bg-[#0f111a]"
                                >
                                    <span>{i + 1}</span>
                                </div>
                            ))}
                            <div
                                onClick={() => setPhone(phone + "0")}
                                className="col-span-full justify-self-center 
                                bg-[#141623e6] border border-white/10 rounded-2xl w-[40px] h-[40px] shadow-xl backdrop-blur
                                flex items-center justify-center cursor-pointer
                                transition-all duration-200 ease-in-out
                                hover:bg-[#1f2233] hover:scale-110 hover:shadow-2xl
                                active:scale-95 active:bg-[#0f111a]"
                            >
                                <span>0</span>
                            </div>
                        </div>
                        <button
                            className="rounded-xl font-medium bg-gradient-to-r from-blue-500 to-blue-700 hover:from-blue-600 hover:to-blue-800 transition p-3 mt-2"
                            onClick={startCall}
                        >
                            📞 Позвонить
                        </button>
                    </div>
                )}

                {callState === 'incoming' && (
                    <div className="flex flex-col items-center gap-4 bg-[#141623e6] border border-white/10 rounded-2xl p-8 shadow-2xl backdrop-blur">
                        <p className="text-lg">Входящий звонок от: {incomingCaller}</p>
                        <div className="flex gap-4">
                            <button
                                className="bg-green-600 hover:bg-green-700 px-4 py-2 rounded-xl"
                                onClick={acceptCall}
                            >
                                ✅ Принять
                            </button>
                            <button
                                className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded-xl"
                                onClick={declineCall}
                            >
                                ❌ Отклонить
                            </button>
                        </div>
                    </div>
                )}

                {(callState === 'outgoing' || callState === 'active') && (
                    <div className="flex flex-col items-center gap-3 bg-[#141623e6] border border-white/10 rounded-2xl p-8 shadow-2xl backdrop-blur">
                        <p className="text-lg">Звонок: {phone || incomingCaller}</p>
                        <p className="text-sm">
                            {String(time.minutes).padStart(2, '0')}:
                            {String(time.seconds).padStart(2, '0')}
                        </p>
                        <div className="flex gap-4 mt-3">
                            <button
                                className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded-xl"
                                onClick={endCall}
                            >
                                🔴 Завершить
                            </button>
                            <button
                                className={`px-4 py-2 rounded-xl ${mute ? "bg-gray-600" : "bg-blue-600 hover:bg-blue-700"}`}
                                onClick={toggleMute}
                            >
                                {mute ? "🔇 Unmute" : "🎤 Mute"}
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Контакты */}
            <div className="h-dvh flex flex-col">
                <div className="flex gap-2 items-center bg-[#141623e6] border border-white/10 rounded-2xl p-2 shadow-2xl backdrop-blur">
                    <h2>Статус</h2>
                    <select
                        className="appearance-none rounded-xl bg-[#1A1B26] px-3 py-2 text-gray-300
                        border border-gray-700 focus:border-blue-500 focus:outline-none cursor-pointer"
                        value={status}
                        onChange={(e) => handleStatusChange(e.target.value as any)}
                    >
                        <option value={Status.WORK}>Работа</option>
                        <option value={Status.PAUSE}>Пауза</option>
                    </select>
                </div>
                <div className="p-4 h-dvh bg-[#141623e6] border border-white/10 rounded-2xl:w
                shadow-2xl backdrop-blur">
                    <h2 className="mb-2 text-lg">Контакты</h2>
                    <div className="flex flex-col gap-2">
                        {phones.map((item, index) => (
                            <p
                                key={index}
                                className="text-[#E0E0E0] cursor-pointer hover:text-white"
                                onClick={() => pastePhone(item.toString())}
                            >
                                {item}
                            </p>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}

