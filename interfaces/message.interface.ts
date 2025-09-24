export interface Message {
    chat: {
        id: number;
        username: string;
    };
    text: string;
    sender: string;
}
