import {
    UserAgent,
    Registerer,
    Invitation,
    Inviter,
    Session,
    SessionState,
    URI,
} from "sip.js";
import { ISIP } from "@/interfaces/sip.interface";
import axios from "axios";
import { Status } from "@/enums/status.enum";

export class SIPService {
    private static router: ReturnType<typeof import("next/navigation").useRouter> | null = null;
    private static ua: UserAgent | null = null;
    private static registerer: Registerer | null = null;
    private static domain: string | null = null;
    private static localStream: MediaStream | null = null;
    private static currentSession: Session | null = null;
    private static onIncomingCallCallback: ((caller: string) => void) | null = null;
    private static onHangupCallback: (() => void) | null = null;
    private static isAudioAttached = false;
    private static originalAudioTrack: MediaStreamTrack | null = null;

    static setRouter(router: ReturnType<typeof import("next/navigation").useRouter>) {
        this.router = router;
    }

    static onIncomingCall(callback: (caller: string) => void) {
        this.onIncomingCallCallback = callback;
    }

    static onHangup(callback: () => void) {
        this.onHangupCallback = callback;
    }

    static getIncomingInvitation(): Invitation | null {
        if (this.currentSession instanceof Invitation) return this.currentSession;
        return null;
    }

    /** Подключение audio element */
    static onAudioReady(audioElement: HTMLAudioElement) {
        if (this.currentSession && !this.isAudioAttached) {
            this.attachRemoteAudio(audioElement);
        }
    }

    /** Подключение к SIP-серверу */
    static async connection(sip: ISIP) {
        if (this.ua) {
            await this.ua.stop();
            this.currentSession = null;
            this.isAudioAttached = false;
        }

        const uri = UserAgent.makeURI(`sip:${sip.username}@${sip.domain}`);

        this.ua = new UserAgent({
            uri,
            authorizationUsername: sip.username,
            authorizationPassword: sip.password,
            transportOptions: {
                server: `wss://${sip.domain}:8089/ws`,
                connectionOptions: { protocols: ["sip"] },
            },
            sessionDescriptionHandlerFactoryOptions: {
                constraints: { audio: true, video: false },
                peerConnectionOptions: { optional: [{ DtlsSrtpKeyAgreement: true }] },
                alwaysAcquireMediaFirst: true,
            },
        });

        this.ua.delegate = {
            onInvite: (invitation: Invitation) => {
                const caller = invitation.remoteIdentity.uri.user || "Неизвестно";
                console.log("📞 Входящий звонок от", caller);

                if (this.onIncomingCallCallback) this.onIncomingCallCallback(caller);

                this.currentSession = invitation;
                this.subscribeSession(invitation);
            },
        };

        this.registerer = new Registerer(this.ua);
        this.domain = sip.domain;

        try {
            this.localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
            console.log("🎤 Микрофон готов, треки:", this.localStream.getAudioTracks());
        } catch (err) {
            alert("Нет доступа к микрофону");
            console.error(err);
            throw err;
        }

        try {
            await this.ua.start();
            await this.registerer.register();
            console.log("✅ Зарегистрирован как", sip.username);
            this.router?.push("/call");
        } catch (error) {
            console.error("Ошибка регистрации:", error);
            throw error;
        }
    }

    /** Приватная подписка на события сессии */
    private static subscribeSession(session: Session) {
        session.stateChange.addListener((state) => {
            console.log("📡 Статус звонка:", state);
            if (state === SessionState.Terminated) {
                console.log("📴 Звонок завершён");
                if (this.onHangupCallback) this.onHangupCallback();
                this.currentSession = null;
                this.isAudioAttached = false;
            }
        });

        // Отслеживаем hangup со стороны абонента
        (session as any).delegate = {
            onBye: () => {
                console.log("📴 Абонент завершил звонок (BYE)");
                if (this.onHangupCallback) this.onHangupCallback();
                this.currentSession = null;
                this.isAudioAttached = false;
            }
        };
    }

    /** Принятие входящего звонка */
    static async callIn(invitation: Invitation, audioElement?: HTMLAudioElement) {
        this.currentSession = invitation;
        this.subscribeSession(invitation);

        try {
            // Подключаем локальный микрофон без "addTrack"
            await invitation.accept({ sessionDescriptionHandlerOptions: { constraints: { audio: true, video: false } } });
            console.log("📞 Входящий звонок принят");

            if (audioElement) {
                const sdh: any = (invitation as any).sessionDescriptionHandler;
                if (!sdh) return;

                const pc: RTCPeerConnection = sdh.peerConnection;
                if (!pc) return;

                // Получаем удалённый аудио трек через getReceivers
                pc.getReceivers().forEach(receiver => {
                    if (receiver.track && receiver.track.kind === "audio") {
                        const remoteStream = new MediaStream([receiver.track]);
                        audioElement.srcObject = remoteStream;
                        audioElement.play().catch(err => console.error(err));
                        this.isAudioAttached = true;
                    }
                });

                // Подписка на ontrack на всякий случай
                pc.ontrack = (event) => {
                    audioElement.srcObject = event.streams[0];
                    audioElement.play().catch(err => console.error(err));
                    this.isAudioAttached = true;
                };
            }
        } catch (err) {
            console.error("Ошибка входящего звонка:", err);
        }
    }

    /** Исходящий звонок */
    static async callOut(phone: string, audioElement?: HTMLAudioElement) {
        if (!this.ua || !this.domain || !this.localStream) return;

        const targetURI = UserAgent.makeURI(`sip:${phone}@${this.domain}`);
        const inviter = new Inviter(this.ua, targetURI as URI, {
            sessionDescriptionHandlerOptions: { constraints: { audio: true, video: false } },
        });

        this.currentSession = inviter;
        this.subscribeSession(inviter);

        // Добавляем локальные аудиотреки в PeerConnection
        const pc = (inviter as any).sessionDescriptionHandler?.peerConnection as RTCPeerConnection;
        if (pc && this.localStream) {
            this.localStream.getTracks().forEach(track => pc.addTrack(track, this.localStream!));
            console.log("🎤 Микрофон подключен к исходящему звонку");
        }

        try {
            await inviter.invite();
            console.log("📤 Исходящий звонок начат");

            if (audioElement) this.attachRemoteAudio(audioElement);
        } catch (e) {
            console.error("Ошибка вызова:", e);
            alert("Не удалось позвонить.");
        }
    }

    /** Завершение звонка */
    static async hangUp() {
        if (this.currentSession) {
            try {
                await this.currentSession.bye();
                console.log("📴 Звонок завершён");
                this.currentSession = null;
                this.isAudioAttached = false;
            } catch (e) {
                console.error("Ошибка при завершении звонка:", e);
            }
        }
    }

    /** Mute / Unmute микрофона */
    static async setMute(muted: boolean) {
        if (!this.localStream) return;

        const audioTrack = this.localStream.getAudioTracks()[0];
        if (!audioTrack) return;

        // Просто выключаем или включаем трек
        audioTrack.enabled = !muted;

        // Для уверенности можно пройтись по senders и убедиться, что track правильный
        if (this.currentSession) {
            const sdh: any = (this.currentSession as any).sessionDescriptionHandler;
            if (sdh?.peerConnection) {
                sdh.peerConnection.getSenders().forEach(sender => {
                    if (sender.track?.kind === "audio" && sender.track !== audioTrack) {
                        sender.replaceTrack(audioTrack).catch(err => console.error(err));
                    }
                });
            }
        }

        console.log(muted ? "🔇 Микрофон выключен" : "🎤 Микрофон включён");
    }




    /** Подключение удалённого аудио */
    private static attachRemoteAudio(audioElement: HTMLAudioElement) {
        if (!audioElement || !this.currentSession || this.isAudioAttached) return;

        const sdh: any = (this.currentSession as any).sessionDescriptionHandler;
        if (!sdh) return;

        const pc: RTCPeerConnection = sdh.peerConnection;
        if (!pc) return;

        pc.ontrack = (event: RTCTrackEvent) => {
            console.log("🎧 Remote track received", event.streams);
            audioElement.srcObject = event.streams[0];
            audioElement.play().catch(err => console.error("Audio play error:", err));
        };

        this.isAudioAttached = true;
    }

    /** Изменение статуса (работа / пауза) */
    static async ChangeStatus(status: Status) {
        const number = 3059;
        const token = "mTTAAVRKyWRI";
        const url = 'https://api.unitalk.cloud/api/phones/inner/setStatus';

        await axios.post(`${url}?number=${number}&status=${status}`, {}, {
            headers: { Authorization: `Bearer ${token}` }
        });
    }
}

