import type { Request, RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { getUserById } from "./database.ts";

export function formatTimestamp(date: Date = new Date()): string {
	const pad = (n: number) => String(n).padStart(2, "0");

	const yyyy = date.getFullYear();
	const mm = pad(date.getMonth() + 1);
	const dd = pad(date.getDate());
	const hh = pad(date.getHours());
	const min = pad(date.getMinutes());
	const ss = pad(date.getSeconds());

	return `${yyyy}-${mm}-${dd} ${hh}:${min}:${ss}`;
}

export const logger: RequestHandler = (req, res, next) => {
	const now = formatTimestamp();

	console.log(`${now}  ${req.method}  ${req.url}`);

	next();
};

const { verify, TokenExpiredError, JsonWebTokenError } = jwt;

const SECRET: string =
	process.env.SECRET ??
	(() => {
		throw new Error("Missing JWT secret.");
	})();

export const AUTH_COOKIE_NAME = "chappy_token";

// Read the JWT from the Authorization header or cookie.
function getToken(req: Request): string | undefined {
	const auth = req.headers.authorization;

	if (auth) {
		if (!auth.startsWith("Bearer ")) {
			return "";
		}

		return auth.slice(7);
	}

	const cookieHeader = req.headers.cookie;

	if (!cookieHeader) {
		return undefined;
	}

	const cookie = cookieHeader
		.split(";")
		.map((item: string) => item.trim())
		.find((item: string) => item.startsWith(`${AUTH_COOKIE_NAME}=`));

	if (!cookie) {
		return undefined;
	}

	return cookie.slice(AUTH_COOKIE_NAME.length + 1);
}

// Verify the JWT and return the user ID.
function verifyUserId(token: string): string | null {
	try {
		const verified = verify(token, SECRET);

		if (
			typeof verified === "string" ||
			!("userId" in verified) ||
			typeof verified.userId !== "string"
		) {
			return null;
		}

		return verified.userId;
	} catch (error: unknown) {
		if (
			error instanceof TokenExpiredError ||
			error instanceof JsonWebTokenError
		) {
			return null;
		}

		throw error;
	}
}

export const requireAuth: RequestHandler = async (req, res, next) => {
	//const auth = req.headers.authorization

	const token = getToken(req);

	if (!token) {
		res.sendStatus(401);
		return;
	}

	try {
		const userId = verifyUserId(token);

		if (!userId) {
			res.sendStatus(401);
			return;
		}

		const user = await getUserById(userId);

		if (!user || ("isDeleted" in user && user.isDeleted)) {
			res.sendStatus(401);
			return;
		}

		res.locals.userId = userId;
		next();
	} catch (error: unknown) {
		next(error);
	}
};

export const optionalAuth: RequestHandler = async (req, res, next) => {
	const token = getToken(req);

	// allow guests when no token is supplied
	if (token === undefined) {
		next();
		return;
	}

	try {
		const userId = verifyUserId(token);

		if (!userId) {
			res.sendStatus(401);
			return;
		}

		const user = await getUserById(userId);

		if (!user || ("isDeleted" in user && user.isDeleted)) {
			res.sendStatus(401);
			return;
		}
		res.locals.userId = userId;
		next();
	} catch (error: unknown) {
		next(error);
	}
};
