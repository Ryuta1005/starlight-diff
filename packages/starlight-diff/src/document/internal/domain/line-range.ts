export class LineRange {
	private constructor(
		public readonly start: number,
		public readonly end: number,
	) {}

	public static create(start: number, end: number): LineRange | undefined {
		if (!LineRange.isHalfOpenRange(start, end)) return;
		return new LineRange(start, end);
	}

	public static fromClosed(start: number, end: number): LineRange | undefined {
		if (end < start) return;
		return LineRange.create(start - 1, end);
	}

	private static isHalfOpenRange(start: number, end: number): boolean {
		return Number.isSafeInteger(start) && Number.isSafeInteger(end) && start >= 0 && end >= start;
	}

	public isEmpty(): boolean {
		return this.start === this.end;
	}

	public overlaps(other: LineRange): boolean {
		return !this.isEmpty() && !other.isEmpty() && this.start < other.end && other.start < this.end;
	}

	public contains(other: LineRange): boolean {
		return this.start <= other.start && other.end <= this.end;
	}
}
