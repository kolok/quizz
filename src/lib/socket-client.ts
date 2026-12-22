"use client";

import { io, type Socket } from "socket.io-client";

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    socket = io({
      path: "/socket.io",
      withCredentials: true,
      transports: ["websocket", "polling"],
    });
  }
  return socket;
}

export function emitWithAck<T>(event: string, payload?: unknown): Promise<T> {
  const s = getSocket();
  return new Promise((resolve) => {
    if (payload === undefined) s.emit(event, (res: T) => resolve(res));
    else s.emit(event, payload, (res: T) => resolve(res));
  });
}
