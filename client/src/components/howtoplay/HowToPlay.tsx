import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";

const HowToPlay = () => {
  return (
    <Dialog>
      <DialogTrigger className="navbar-link">How to play</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>How to Play</DialogTitle>
          <DialogDescription className="text-base" asChild>
            <div>
              <p>
                In guess the word, you're given a mystery word. Your goal is to
                figure out what it is.
              </p>
              <Separator className="my-4" />
              <p>
                You could try guessing what it is right away, but the odds of you
                getting it would be pretty unlikely. Instead, you can also ask Yes
                or No questions to try to obtain information about the word, and
                narrow down the possibilities.
              </p>
              <Separator className="my-4" />
              <p>
                You win the game when you correctly guess the mystery word! For an
                added challenge, try to do it in as few guesses or in as little time
                as possible.
              </p>
              <Separator className="my-4" />
              <p>
                We're using generative AI to respond to your questions, so try to
                make sure they're as clear as possible so that it can understand
                properly!
              </p>
              <Separator className="my-4" />
              <p>The mystery word changes every day at 00:00 UTC.</p>
            </div>
          </DialogDescription>
        </DialogHeader>
      </DialogContent>
    </Dialog>
  );
};

export default HowToPlay;
