import {and,eq,isNull,sql} from 'drizzle-orm';
import {db} from '../db';
import {users} from '../db/schema';
import type {User} from '../db/schema';

/** Models (M in MVC): database access for the `users` table only. */

export async function findUserById(id:string):Promise<User|undefined>{
 const [row]=await db.select().from(users).where(eq(users.id,id)).limit(1);
 return row;
}

export async function findUserByGoogleId(googleId:string):Promise<User|undefined>{
 const [row]=await db.select().from(users).where(eq(users.googleId,googleId)).limit(1);
 return row;
}

export async function findUserByEmail(email:string):Promise<User|undefined>{
 const [row]=await db.select().from(users).where(sql`lower(${users.email}) = ${email.trim().toLowerCase()}`).limit(1);
 return row;
}

export async function findUserByUsername(username:string):Promise<User|undefined>{
 const [row]=await db.select().from(users).where(sql`lower(${users.username}) = ${username.trim().toLowerCase()}`).limit(1);
 return row;
}

/** Creates a Google user with no username/avatar yet (profile setup comes next). */
export async function createGoogleUser(data:{googleId:string;email:string}):Promise<User>{
 const [row]=await db.insert(users).values({
  googleId:data.googleId,
  email:data.email.trim().toLowerCase(),
 }).returning();
 return row;
}

export async function linkGoogleId(id:string,googleId:string):Promise<User>{
 const [row]=await db.update(users).set({googleId,updatedAt:new Date()}).where(eq(users.id,id)).returning();
 return row;
}

/**
 * Sets username + avatar for a user who hasn't completed setup yet.
 * Returns undefined when the profile was already set up (or the user is gone).
 */
export async function completeUserProfile(id:string,data:{username:string;avatar:string}):Promise<User|undefined>{
 const [row]=await db.update(users)
  .set({username:data.username,avatar:data.avatar,updatedAt:new Date()})
  .where(and(eq(users.id,id),isNull(users.username)))
  .returning();
 return row;
}
