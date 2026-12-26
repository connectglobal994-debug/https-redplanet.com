// Candidate-side keyword comparison, not a hiring or eligibility decision.
// No profile information is transmitted and no protected attributes are used.
export function careerSkills(input: string): string[] {
  return Array.from(new Set(input.split(',').map(value => value.trim().toLowerCase()).filter(value => value.length >= 2 && value.length <= 60))).slice(0, 15);
}

export function careerMatch(skills: string[], listing: { title: string; description: string; category: string }): string[] {
  const content = [listing.title, listing.description, listing.category].join(' ').toLowerCase();
  return skills.filter(skill => {
    const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp('(^|[^a-z0-9])' + escaped + '(?=$|[^a-z0-9])', 'i').test(content);
  });
}
