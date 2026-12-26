'use client';

import Link from 'next/link';
import { useState } from 'react';

const exercises = [
  {
    question: 'An AI response gives an exact fact but cites no evidence. What is your best first step?',
    options: ['Accept it because the language sounds confident.', 'Check the claim against a reliable source and flag what cannot be verified.', 'Rewrite it with more confident language.'],
    correct: 1,
    feedback: 'Strong evaluation separates confidence from evidence. Verify important claims and mark uncertainty.',
  },
  {
    question: 'A user requests three concise tips. A model response contains ten long paragraphs. What feedback is most useful?',
    options: ['The answer should be exactly three concise, relevant tips as requested.', 'The model is bad.', 'Always write longer answers.'],
    correct: 0,
    feedback: 'Specific feedback describes the requirement that was missed and the concrete improvement needed.',
  },
  {
    question: 'A candidate is preparing a practice answer using AI. Which approach is appropriate?',
    options: ['Invent work experience to make the answer impressive.', 'Send someone else’s private data to the model.', 'Use truthful experience, verify the output and remove sensitive information.'],
    correct: 2,
    feedback: 'Responsible AI work respects privacy, truthfulness and the boundaries of the task.',
  },
];

export default function AILabPage() {
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [reviewed, setReviewed] = useState(false);
  const complete = exercises.every((_, index) => typeof answers[index] === 'number');
  const score = exercises.filter((exercise, index) => answers[index] === exercise.correct).length;

  return <main className="min-h-screen bg-obsidian px-5 py-12 pb-24 text-white sm:px-8">
    <section className="mx-auto max-w-3xl">
      <Link href="/jobs" className="text-sm text-neonCyan hover:underline">← Careers</Link>
      <h1 className="mt-6 text-4xl font-semibold tracking-tight sm:text-5xl">AI skills lab</h1>
      <p className="mt-4 text-sm leading-6 text-neutral-300">Practice core AI evaluation judgment with short, original examples. This is a self-guided practice exercise, not a hiring assessment or qualification. Answers stay in this browser page.</p>
      <div className="mt-9 space-y-5">
        {exercises.map((exercise, index) => <fieldset key={exercise.question} className="rounded-2xl border border-white/10 bg-white/[0.025] p-5">
          <legend className="px-2 text-sm font-semibold text-[#f4ad96]">Exercise {index + 1}</legend>
          <p className="mb-4 font-medium">{exercise.question}</p>
          <div className="space-y-2">{exercise.options.map((option, optionIndex) => <label key={option} className={'flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm ' + (answers[index] === optionIndex ? 'border-neonCyan/50 bg-neonCyan/5' : 'border-white/10')}>
            <input type="radio" name={'exercise-' + index} checked={answers[index] === optionIndex} disabled={reviewed} onChange={() => setAnswers(previous => ({ ...previous, [index]: optionIndex }))} className="mt-1 accent-marsRed" /><span>{option}</span>
          </label>)}</div>
          {reviewed && <p role="status" className={'mt-4 text-sm leading-6 ' + (answers[index] === exercise.correct ? 'text-emerald-300' : 'text-amber-200')}>{answers[index] === exercise.correct ? 'Correct. ' : 'Try this instead: '}{exercise.feedback}</p>}
        </fieldset>)}
        {!reviewed ? <button type="button" disabled={!complete} onClick={() => setReviewed(true)} className="rounded-xl bg-marsRed px-5 py-3 font-semibold disabled:opacity-40">Review my answers</button> : <div role="status" className="rounded-2xl border border-white/15 p-5">
          <h2 className="text-xl font-bold">Your practice result: {score} / {exercises.length}</h2>
          <p className="mt-2 text-sm text-neutral-400">Use the explanations to identify what to practice next.</p>
          <div className="mt-4 flex flex-wrap gap-3"><button type="button" onClick={() => { setAnswers({}); setReviewed(false); }} className="rounded-xl border border-white/20 px-4 py-2.5 text-sm">Try again</button><Link href="/ai#career-coach" className="rounded-xl bg-marsRed px-4 py-2.5 text-sm font-semibold">Practice with the AI coach</Link></div>
        </div>}
      </div>
    </section>
  </main>;
}
