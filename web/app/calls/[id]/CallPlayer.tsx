"use client";

import { useRef, useState } from "react";
import Timeline from "./Timeline";
import { formatTime } from "@/lib/calls/format";
import { describeEvent } from "@/lib/calls/describe";
import { seekTarget } from "@/lib/calls/timeline";
import { issueKind } from "@/lib/calls/issues";

type Segment = {
  id: number;
  speaker: string;
  start_s: number;
  end_s: number;
  text: string;
  language: string | null;
};
type Event = {
  id: number;
  type: string;
  at_s: number;
  value_s: number | null;
  ok: boolean;
  details: unknown;
};

export default function CallPlayer({
  callerUrl,
  agentUrl,
  duration,
  segments,
  events,
}: {
  callerUrl: string | null;
  agentUrl: string | null;
  duration: number;
  segments: Segment[];
  events: Event[];
}) {
  // The recording is two separate tracks, so we play both elements together to hear the call.
  const callerAudio = useRef<HTMLAudioElement>(null);
  const agentAudio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const available = Boolean(callerUrl && agentUrl);
  const seek = (at_s: number) => {
    if (!available) return;
    const target = seekTarget(at_s);
    if (callerAudio.current) callerAudio.current.currentTime = target;
    if (agentAudio.current) agentAudio.current.currentTime = target;
    void callerAudio.current?.play();
    void agentAudio.current?.play();
    setPlaying(true);
  };
  const toggle = () => {
    if (!available) return;
    if (playing) {
      callerAudio.current?.pause();
      agentAudio.current?.pause();
      setPlaying(false);
    } else {
      void callerAudio.current?.play();
      void agentAudio.current?.play();
      setPlaying(true);
    }
  };
  const orderedEvents = [...events].sort(
    (a, b) =>
      Number(Boolean(issueKind(b))) - Number(Boolean(issueKind(a))) ||
      a.at_s - b.at_s,
  );
  return (
    <section className="mt-8 space-y-4 rounded-lg border border-neutral-200 p-4 dark:border-neutral-800">
      {callerUrl && (
        <audio
          ref={callerAudio}
          src={callerUrl}
          preload="metadata"
          className="hidden"
        />
      )}
      {agentUrl && (
        <audio
          ref={agentAudio}
          src={agentUrl}
          preload="metadata"
          className="hidden"
          onTimeUpdate={(event) =>
            setCurrentTime(event.currentTarget.currentTime)
          }
          onEnded={() => setPlaying(false)}
        />
      )}
      {available ? (
        <div className="flex items-center gap-3">
          <button className="btn-secondary" onClick={toggle}>
            {playing ? "Pause" : "Play"}
          </button>
          <span className="text-sm tabular-nums">
            {formatTime(currentTime)} / {formatTime(duration)}
          </span>
        </div>
      ) : (
        <p className="text-sm text-neutral-500">Audio unavailable</p>
      )}
      <Timeline
        segments={segments}
        events={events}
        duration={duration}
        onSeek={seek}
      />
      <ol className="space-y-1">
        {orderedEvents.map((event) => {
          const issue = issueKind(event);
          return (
            <li key={event.id}>
              <button
                disabled={!available}
                onClick={() => seek(event.at_s)}
                className={`w-full rounded px-2 py-1 text-left text-sm disabled:cursor-not-allowed disabled:opacity-60 ${issue ? "text-red-700" : "text-neutral-600 dark:text-neutral-300"}`}
              >
                {describeEvent(event)}
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
