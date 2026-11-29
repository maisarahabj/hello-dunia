-- Recovery draft. Review intervening writes before use; do not blindly run later.
BEGIN;
SET LOCAL lock_timeout='5s';
LOCK TABLE public.activities IN ACCESS EXCLUSIVE MODE;
ALTER TABLE public.activities ALTER COLUMN learn_content TYPE text USING learn_content::text;
UPDATE public.activities SET learn_content=NULL WHERE activity_id='L10P1';
UPDATE public.activities SET learn_content=NULL WHERE activity_id='L10P2';
UPDATE public.activities SET learn_content=NULL WHERE activity_id='L11P1';
UPDATE public.activities SET learn_content=NULL WHERE activity_id='L11P2';
UPDATE public.activities SET learn_content=NULL WHERE activity_id='L12P1';
UPDATE public.activities SET learn_content=NULL WHERE activity_id='L12P2';
UPDATE public.activities SET learn_content='Programs receive information and display results.

Input: Information provided to a system. For example, typing a message into a text field.

Output: Information produced or displayed by a system. For example, showing a message on the screen.

In Java, programs can display text using System.out.println().

This statement prints a message to the output console. Each println() displays its result on a new line.

In this activity, your avatar represents the visual output. When you type a message and press Print, Hello Dunia displays the message in a speech bubble above your avatar and records it in the output history.

You will explore how output works visually before writing your first Java statements in Phase 2.' WHERE activity_id='L1P1';
UPDATE public.activities SET learn_content='Java programs can display information using System.out.println().

It evaluates the value or expression inside the parentheses and prints the result to the output console.

For example, System.out.println("Hello Dunia"); displays the text Hello Dunia. The double quotation marks identify a Java string literal; they are not part of the output.

println() also adds a line break, so the next printed result begins on a new line.

Hello Dunia displays these messages in the output console within the editor panel on your left. You can experiment with messages, then use the exact text in Your Task to complete this activity.

In Phase 1, you printed messages through an avatar without writing Java code. In Phase 2, you will write and execute the Java output statements yourself.' WHERE activity_id='L1P2';
UPDATE public.activities SET learn_content='Programs need to store information so that they can use or change it later.
In Java, we use variables to store values. Every variable has a name and a data type.
Think of a variable as a labelled box. Its name identifies it, while its data type determines what it can store.

Java has several data types.

int — Whole numbers, like 10 or 50.
double — Numbers that can include a fractional part, like 3.14
String — Text in quotation marks, like "Dunia"
boolean — Either true or false

For example: int score = 50;

Here, int is the data type, score is the variable name, and 50 is its value.

In this activity, you''ll explore how Java stores different types of values.' WHERE activity_id='L2P1';
UPDATE public.activities SET learn_content='Java uses variables to store information that a program can use or change.

A variable declaration follows this structure:
dataType variableName = value;

In Hello Dunia, variables can define your avatar''s position, name, speed and visibility.
When you change a variable''s value and run the program again, you can observe how it affects the scene.

For this activity, the intended behaviour is:

Variable
Game canvas behaviour

avatarX
Changes the avatar''s horizontal position

avatarY
Changes the avatar''s vertical position

avatarName
Updates the name label

moveSpeed
Controls the avatar’s built-in left/right movement speed

isVisible
Controls whether the avatar is visible

After a successful run, Hello Dunia applies your variables to the avatar. You do not need to create a sprite or write JavaScript.

Canvas coordinates start at the top-left: increasing avatarX moves right, and increasing avatarY moves down. In this activity, the position refers to the avatar''s feet. Click the game view and use the left/right arrow keys to move. moveSpeed controls how quickly the avatar moves. Press STOP to pause; RUN applies your variables again.' WHERE activity_id='L2P2';
UPDATE public.activities SET phase=1, title='CONTENT PENDING — L3P1', level_id='L3', is_active=false, task_desc=NULL, task_goal=NULL, task_steps=NULL, game_config=NULL, sequence_no=1, starter_code=NULL, activity_type='visual', learn_content=NULL, validation_rules=NULL, prerequisite_activity_id=NULL WHERE activity_id='L3P1';
UPDATE public.activities SET phase=2, title='CONTENT PENDING — L3P2', level_id='L3', is_active=false, task_desc=NULL, task_goal=NULL, task_steps=NULL, game_config=NULL, sequence_no=2, starter_code=NULL, activity_type='code', learn_content=NULL, validation_rules=NULL, prerequisite_activity_id=NULL WHERE activity_id='L3P2';
UPDATE public.activities SET learn_content=NULL WHERE activity_id='L4P1';
UPDATE public.activities SET learn_content=NULL WHERE activity_id='L4P2';
UPDATE public.activities SET learn_content=NULL WHERE activity_id='L5P1';
UPDATE public.activities SET learn_content=NULL WHERE activity_id='L5P2';
UPDATE public.activities SET learn_content=NULL WHERE activity_id='L6P1';
UPDATE public.activities SET learn_content=NULL WHERE activity_id='L6P2';
UPDATE public.activities SET learn_content=NULL WHERE activity_id='L7P1';
UPDATE public.activities SET learn_content=NULL WHERE activity_id='L7P2';
UPDATE public.activities SET learn_content=NULL WHERE activity_id='L8P1';
UPDATE public.activities SET learn_content=NULL WHERE activity_id='L8P2';
UPDATE public.activities SET learn_content=NULL WHERE activity_id='L9P1';
UPDATE public.activities SET learn_content=NULL WHERE activity_id='L9P2';
UPDATE public.levels SET title='Casting & Operators' WHERE level_id='L3';
COMMIT;
