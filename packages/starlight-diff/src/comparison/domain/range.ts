export interface LineRange {
	start: number;
	end: number;
}

export interface ChangeRange {
	before: LineRange;
	after: LineRange;
}
