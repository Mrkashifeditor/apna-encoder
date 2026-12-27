FROM node:20-slim
RUN apt-get update && apt-get install -y ffmpeg && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY server.js package.json ./
COPY german-loop-small.mp4 /app/german-loop-small.mp4
ENV LOOP_VIDEO=/app/german-loop-small.mp4
CMD ["node","server.js"]
