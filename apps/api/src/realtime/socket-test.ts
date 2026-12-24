import { io } from "socket.io-client";

const API_URL = "http://localhost:4000";
const MATCH_ID = "YOUR_MATCH_ID";

const socket = io(API_URL, {
    transports: ["websocket"],
});

socket.on("connect", () => {
    console.log("Connected:", socket.id);

    socket.emit("match:join", MATCH_ID, (response: unknown) => {
        console.log("Join response:", response);
    });
});

socket.on("score:updated", (data) => {
    console.log("LIVE SCORE:", data);
});

socket.on("wicket:fallen", (data) => {
    console.log("WICKET:", data);
});

socket.on("boundary:four", (data) => {
    console.log("FOUR!");
});

socket.on("boundary:six", (data) => {
    console.log("SIX!");
});

socket.on("over:completed", (data) => {
    console.log("OVER COMPLETED:", data);
});

socket.on("innings:completed", (data) => {
    console.log("INNINGS COMPLETED:", data);
});

socket.on("innings:started", (data) => {
    console.log("INNINGS STARTED:", data);
});

socket.on("score:corrected", (data) => {
    console.log("SCORE CORRECTED:", data);
});

socket.on("connect_error", (error) => {
    console.error("Connection error:", error.message);
});

socket.on("disconnect", (reason) => {
    console.log("Disconnected:", reason);
});