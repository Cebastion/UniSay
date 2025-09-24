'use client';

import { ISIP } from "@/interfaces/sip.interface";
import { SIPService } from "@/services/sip.service";
import { useState, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation"

export default function Home() {
    const router = useRouter();
    const [form, setForm] = useState<ISIP>({
        domain: "",
        username: "",
        password: "",
    });
    const [WordDay, setWordDay] = useState<string>('');

    const handleDay = () => {
        const date = new Date();
        const time = date.getHours();

        if (time >= 5 && time < 12) {
            setWordDay('Доброе утро');
        } else if (time >= 12 && time < 18) {
            setWordDay('Добрый день');
        } else if (time >= 18 && time < 23) {
            setWordDay('Добрый вечер');
        } else {
            setWordDay('Доброй ночи');
        }
    }

    useEffect(() => {
        handleDay();
    }, []);

    const handleForm = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setForm(prev => ({
            ...prev,
            [name]: value,
        }));
    }, []);

    const handleSubmit = useCallback((e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        SIPService.setRouter(router)
        SIPService.connection(form);
    }, [form]);

    return (
        <div className="w-full h-dvh flex justify-center items-center">
            <form className="w-[360px] bg-[#141623e6] border border-white/10 rounded-2xl p-8 shadow-2xl backdrop-blur text-center flex flex-col gap-5" onSubmit={handleSubmit}>
                <h2 className="text-xl font-semibold mb-6 text-white">{WordDay}</h2>

                <div className="relative">
                    <input
                        id="domain"
                        name="domain"
                        type="text"
                        placeholder="Domain"
                        value={form.domain}
                        onChange={handleForm}
                        required
                        className="p-3 pl-12 rounded-xl bg-white/5 border border-white/10 text-white placeholder-gray-400 focus:border-blue-500 focus:outline-none"
                    />
                    <div className="absolute top-1/2 left-8 -translate-y-1/2 w-7 h-7 pointer-events-none">
                        <img src="/domain.svg" alt="" className="w-full h-full" />
                    </div>
                </div>
                <div className="relative">
                    <input
                        id="Phone"
                        name="username"
                        type="text"
                        placeholder="Phone"
                        value={form.username}
                        onChange={handleForm}
                        required
                        className="p-3 pl-12 rounded-xl bg-white/5 border border-white/10 text-white placeholder-gray-400 focus:border-blue-500 focus:outline-none"
                    />
                    <div className="absolute top-1/2 left-8 -translate-y-1/2 w-7 h-7 pointer-events-none">
                        <img src="/phone.svg" alt="" className="w-full h-full" />
                    </div>
                </div>
                <div className="relative">
                    <input
                        id="Password"
                        name="password"
                        type="password"
                        placeholder="Password"
                        value={form.password}
                        onChange={handleForm}
                        required
                        className="p-3 pl-12 rounded-xl bg-white/5 border border-white/10 text-white placeholder-gray-400 focus:border-blue-500 focus:outline-none"
                    />
                    <div className="absolute top-1/2 left-8 -translate-y-1/2 w-7 h-7 pointer-events-none">
                        <img src="/password.svg" alt="" className="w-full h-full" />
                    </div>
                </div>
                <button className="rounded-xl font-medium bg-gradient-to-r from-blue-500 to-blue-700 hover:from-blue-600 hover:to-blue-800 transition p-3" type="submit">Log in</button>
            </form>
        </div>
    );
}

