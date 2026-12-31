import {
  describe,
  expect,
  it,
} from 'vitest';

import { gitSafetyReason } from './gitSafetyUtils.ts';

interface CommandProbe {
  command: string;
  label: string;
}

const shellWrapped = (command: string, depth: number): string => {
  let wrapped = command;

  for (let index = 0; index < depth; index += 1) {
    wrapped = `bash -c ${JSON.stringify(wrapped)}`;
  }

  return wrapped;
};

const BLOCKED = /^Blocked `/u;
const UNREADABLE = /^The git safety guard could not read this command/u;

const DENIED: CommandProbe[] = [
  {
    label: 'global -c before stash',
    command: 'git -c core.pager=cat stash',
  },
  {
    label: 'global --git-dir before stash',
    command: 'git --git-dir .git stash',
  },
  {
    label: 'global --work-tree before stash',
    command: 'git --work-tree . stash',
  },
  {
    label: 'global --namespace before stash',
    command: 'git --namespace lintel stash',
  },
  {
    label: 'global --exec-path before stash',
    command: 'git --exec-path /usr/lib/git-core stash',
  },
  {
    label: 'global --super-prefix before stash',
    command: 'git --super-prefix sub/ stash',
  },
  {
    label: 'global --config-env before stash',
    command: 'git --config-env core.pager=PAGER stash',
  },
  {
    label: 'add with A inside combined short options',
    command: 'git add -vA',
  },
  {
    label: 'direct stash',
    command: 'git stash',
  },
  {
    label: 'direct reset',
    command: 'git reset --hard HEAD',
  },
  {
    label: 'commit --no-verify',
    command: 'git commit --no-verify',
  },
  {
    label: 'commit --amend',
    command: 'git commit --amend',
  },
  {
    label: 'add -A',
    command: 'git add -A',
  },
  {
    label: 'add --all',
    command: 'git add --all',
  },
  {
    label: 'add dot',
    command: 'git add .',
  },
  {
    label: 'quoted add dot',
    command: 'git add "."',
  },
  {
    label: 'global -C before stash',
    command: 'git -C . stash',
  },
  {
    label: 'global --no-pager before reset',
    command: 'git --no-pager reset --hard HEAD',
  },
  {
    label: 'add option before -A',
    command: 'git add -v -A',
  },
  {
    label: 'env wrapper',
    command: 'env LINTEL_TEST=1 git commit --amend',
  },
  {
    label: 'env split-string wrapper',
    command: "env -S 'git stash'",
  },
  {
    label: 'env long split-string wrapper',
    command: "env --split-string 'git reset --hard HEAD'",
  },
  {
    label: 'env separate short split with trailing argv',
    command: 'env -S git stash',
  },
  {
    label: 'env attached short split with trailing argv',
    command: 'env -Sgit stash',
  },
  {
    label: 'env separate long split with trailing argv',
    command: 'env --split-string git stash',
  },
  {
    label: 'env attached long split with trailing argv',
    command: 'env --split-string=git reset --hard HEAD',
  },
  {
    label: 'env separate path operand',
    command: 'env -P /usr/bin git stash',
  },
  {
    label: 'env attached path operand',
    command: 'env -P/usr/bin git stash',
  },
  {
    label: 'env option operand',
    command: 'env --unset LINTEL_TEST git stash',
  },
  {
    label: 'command wrapper',
    command: 'command git add --all',
  },
  {
    label: 'shell wrapper',
    command: "bash -c 'git -C . stash'",
  },
  {
    label: 'five nested shell wrappers',
    command: shellWrapped('git stash', 5),
  },
  {
    label: 'exec argv-zero wrapper',
    command: 'exec -a linteljs git reset --hard HEAD',
  },
  {
    label: 'nohup option terminator',
    command: 'nohup -- git stash',
  },
  {
    label: 'sudo wrapper',
    command: 'sudo -u root git reset --hard HEAD',
  },
  {
    label: 'and-separated invocation',
    command: 'echo safe && git -C . stash',
  },
  {
    label: 'pipe-separated invocation',
    command: 'printf safe | git --no-pager reset --hard HEAD',
  },
  {
    label: 'newline-separated invocation',
    command: 'git status\ngit add -v -A',
  },
  {
    label: 'command substitution',
    command: 'echo "$(git stash)"',
  },
  {
    label: 'backtick substitution',
    command: 'x=`git reset --hard HEAD`',
  },
  {
    label: 'subshell',
    command: '(git stash)',
  },
  {
    label: 'compound command',
    command: 'for f in a; do git add -A; done',
  },
  {
    label: 'substitution in an unquoted heredoc',
    command: "cat <<EOF\nit's $(git stash)\nEOF",
  },
  {
    label: 'invocation after a quoted heredoc',
    command: "cat <<'EOF'\nit's\nEOF\ngit stash",
  },
  {
    label: 'amend beside a substituted message',
    command: 'git commit -m "$(echo x)" --amend',
  },
  {
    label: 'commit -n, the short --no-verify',
    command: 'git commit -n -F m.txt',
  },
  {
    label: '-n inside a short cluster',
    command: 'git commit -an -F m.txt',
  },
  {
    label: 'an abbreviated --no-verify',
    command: 'git push --no-verif',
  },
  {
    label: 'an abbreviated --amend',
    command: 'git commit --amen -F m.txt',
  },
  {
    label: 'add ./',
    command: 'git add ./',
  },
  {
    label: 'add :/ (the whole tree)',
    command: 'git add :/',
  },
  {
    label: 'add :(top)',
    command: 'git add ":(top)"',
  },
  {
    label: 'the whole tree beside a path',
    command: 'git add . src/app.ts',
  },
  {
    label: 'an abbreviated add --all',
    command: 'git add --al',
  },
  {
    label: 'add --all cut to one letter',
    command: 'git add --a',
  },
  {
    label: 'timeout 60 git add -A',
    command: 'timeout 60 git add -A',
  },
  {
    label: 'echo a | xargs git add -A',
    command: 'echo a | xargs git add -A',
  },
  {
    label: 'nice git stash',
    command: 'nice git stash',
  },
  {
    label: 'stdbuf -oL git stash',
    command: 'stdbuf -oL git stash',
  },
  {
    label: 'watch git stash',
    command: 'watch git stash',
  },
  {
    label: 'eval "git stash"',
    command: 'eval "git stash"',
  },
  {
    label: 'find . -exec git add -A ";"',
    command: 'find . -exec git add -A ";"',
  },
  {
    label: 'git stage -A',
    command: 'git stage -A',
  },
  {
    label: 'git stage .',
    command: 'git stage .',
  },
  {
    label: 'git add ./.',
    command: 'git add ./.',
  },
  {
    label: 'git add .//',
    command: 'git add .//',
  },
  {
    label: 'git add "*"',
    command: 'git add "*"',
  },
  {
    label: 'git add "./**"',
    command: 'git add "./**"',
  },
  {
    label: 'git add "*/*"',
    command: 'git add "*/*"',
  },
  {
    label: 'git add ..',
    command: 'git add ..',
  },
  {
    label: 'git add ../..',
    command: 'git add ../..',
  },
  {
    label: 'git add $PWD',
    command: 'git add $PWD',
  },
  {
    label: 'git add "${PWD}/"',
    command: 'git add "${PWD}/"',
  },
  {
    label: 'git add ":(top,glob)**"',
    command: 'git add ":(top,glob)**"',
  },
  {
    label: 'git add ":!dist"',
    command: 'git add ":!dist"',
  },
  {
    label: 'git add ":^dist"',
    command: 'git add ":^dist"',
  },
  {
    label: 'git add ":/!dist"',
    command: 'git add ":/!dist"',
  },
  {
    label: 'git add -v ":(exclude)dist"',
    command: 'git add -v ":(exclude)dist"',
  },
  {
    label: 'git add --no-ignore-removal',
    command: 'git add --no-ignore-removal',
  },
  {
    label: 'git add --no-i',
    command: 'git add --no-i',
  },
  {
    label: 'git rebase -x "git add -A" main',
    command: 'git rebase -x "git add -A" main',
  },
  {
    label: 'git rebase -ix "git stash" main',
    command: 'git rebase -ix "git stash" main',
  },
  {
    label: 'git rebase --exec "git stash" main',
    command: 'git rebase --exec "git stash" main',
  },
  {
    label: 'git rebase "--exec=git stash" main',
    command: 'git rebase "--exec=git stash" main',
  },
  {
    label: 'git rebase -x "pnpm test" -x "git stash" main',
    command: 'git rebase -x "pnpm test" -x "git stash" main',
  },
  {
    label: 'git bisect run git stash',
    command: 'git bisect run git stash',
  },
  {
    label: 'git bisect run sh -c "git stash"',
    command: 'git bisect run sh -c "git stash"',
  },
  {
    label: 'git submodule foreach "git stash"',
    command: 'git submodule foreach "git stash"',
  },
  {
    label: 'git submodule foreach --recursive "git stash"',
    command: 'git submodule foreach --recursive "git stash"',
  },
  {
    label: 'git submodule foreach sh -c "echo \'a b\'; git stash"',
    command: 'git submodule foreach sh -c "echo \'a b\'; git stash"',
  },
  {
    label: 'HUSKY=0 git commit',
    command: 'HUSKY=0 git commit',
  },
  {
    label: 'env HUSKY=0 git push',
    command: 'env HUSKY=0 git push',
  },
  {
    label: 'HUSKY=0 bash -c "git commit"',
    command: 'HUSKY=0 bash -c "git commit"',
  },
  {
    label: 'export HUSKY=0',
    command: 'export HUSKY=0',
  },
  {
    label: 'declare -x HUSKY=0; git commit',
    command: 'declare -x HUSKY=0; git commit',
  },
  {
    label: 'typeset -x HUSKY=0; git commit',
    command: 'typeset -x HUSKY=0; git commit',
  },
  {
    label: 'git -c core.hooksPath=/dev/null commit',
    command: 'git -c core.hooksPath=/dev/null commit',
  },
  {
    label: 'git -c core.hookspath= push',
    command: 'git -c core.hookspath= push',
  },
  {
    label: 'git --config-env=core.hooksPath=X commit',
    command: 'git --config-env=core.hooksPath=X commit',
  },
  {
    label: 'git --config-env core.hooksPath=X commit',
    command: 'git --config-env core.hooksPath=X commit',
  },
  {
    label: 'GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=core.hooksPath git commit',
    command: 'GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=core.hooksPath git commit',
  },
  {
    label: 'git config core.hooksPath /dev/null',
    command: 'git config core.hooksPath /dev/null',
  },
  {
    label: 'git config --global core.hooksPath x',
    command: 'git config --global core.hooksPath x',
  },
  {
    label: 'git config set core.hooksPath x',
    command: 'git config set core.hooksPath x',
  },
  {
    label: 'git config unset core.hooksPath',
    command: 'git config unset core.hooksPath',
  },
  {
    label: 'git config --add core.hooksPath x',
    command: 'git config --add core.hooksPath x',
  },
  {
    label: 'git config --replace-all core.hooksPath x',
    command: 'git config --replace-all core.hooksPath x',
  },
  {
    label: 'git config --unset core.hooksPath',
    command: 'git config --unset core.hooksPath',
  },
  {
    label: 'git config --unset-all core.hooksPath',
    command: 'git config --unset-all core.hooksPath',
  },
  {
    label: 'git diff "$(git stash create)"',
    command: 'git diff "$(git stash create)"',
  },
  {
    label: 'git commit --amend -m $(date)',
    command: 'git commit --amend -m $(date)',
  },
  {
    label: 'git stash $(date)',
    command: 'git stash $(date)',
  },
  {
    label: 'add :.',
    command: 'git add :.',
  },
  {
    label: 'add with only an exclusion after other magic',
    command: 'git add ":(top,exclude)src"',
  },
  {
    label: 'add with only an exclusion before other magic',
    command: 'git add ":(exclude,icase)src"',
  },
];

const UNREADABLE_COMMANDS: CommandProbe[] = [
  {
    label: 'a global option with no value',
    command: 'git -C',
  },
  {
    label: 'a computed operand holding -m past its start',
    command: 'git push "feat-m$(date)"',
  },
  {
    label: 'env missing path operand',
    command: 'env -P',
  },
  {
    label: 'env empty split string',
    command: 'env --split-string=',
  },
  {
    label: 'env unknown long option',
    command: 'env --future-path /usr/bin git status',
  },
  {
    label: 'env unknown short option',
    command: 'env -Q /usr/bin git status',
  },
  {
    label: 'tokenizer failure',
    command: 'echo "unterminated',
  },
  {
    label: 'recursion depth exhaustion',
    command: shellWrapped('echo safe', 9),
  },
  {
    label: 'computed command name',
    command: '$(echo git) stash',
  },
  {
    label: 'computed subcommand',
    command: 'git "$(echo stash)"',
  },
  {
    label: 'computed operand',
    command: 'git commit "$(echo --no-verify)"',
  },
  {
    label: 'unquoted substitution',
    command: 'git commit -m $(echo x)',
  },
  {
    label: 'echo a | xargs git add',
    command: 'echo a | xargs git add',
  },
  {
    label: 'xargs -I{} git add {}',
    command: 'xargs -I{} git add {}',
  },
  {
    label: 'find . -name x -exec git add {} +',
    command: 'find . -name x -exec git add {} +',
  },
  {
    label: 'git add $(git diff --name-only)',
    command: 'git add $(git diff --name-only)',
  },
  {
    label: 'git -C $(pwd) diff',
    command: 'git -C $(pwd) diff',
  },
  {
    label: 'git $(echo diff) stash',
    command: 'git $(echo diff) stash',
  },
  {
    label: 'HUSKY="$(echo 0)" git commit',
    command: 'HUSKY="$(echo 0)" git commit',
  },
  {
    label: 'git push origin "$(git branch --show-current)"',
    command: 'git push origin "$(git branch --show-current)"',
  },
  {
    label: 'git commit --author "$(a)"',
    command: 'git commit --author "$(a)"',
  },
  {
    label: 'git commit -vc "$(a)"',
    command: 'git commit -vc "$(a)"',
  },
  {
    label: 'git rebase -x "echo \'open" main',
    command: 'git rebase -x "echo \'open" main',
  },
  {
    label: 'eval "$(a) && git log"',
    command: 'eval "$(a) && git log"',
  },
  {
    label: 'FOO=$(a) git push $(b)',
    command: 'FOO=$(a) git push $(b)',
  },
  {
    label: 'a substitution after a message',
    command: 'git commit -m x "$(a)"',
  },
  {
    label: 'a substitution after a joined message',
    command: 'git commit --message=x "$(a)"',
  },
  {
    label: 'a substitution after a path ending like a message option',
    command: 'git commit src/date-form "$(a)"',
  },
];

const CLEARED: CommandProbe[] = [
  {
    label: 'git with no subcommand',
    command: 'git --version',
  },
  {
    label: 'add of a path holding -A',
    command: 'git add my-App.ts',
  },
  {
    label: 'add with a short option and no A',
    command: 'git add -v file.ts',
  },
  {
    label: 'add after a global -C dot',
    command: 'git -C . add file.ts',
  },
  {
    label: '--amend on a subcommand other than commit',
    command: 'git notes --amend',
  },
  {
    label: 'dot on a subcommand other than add',
    command: 'git diff .',
  },
  {
    label: 'status',
    command: 'git status',
  },
  {
    label: 'explicit source path',
    command: 'git add src/app.ts',
  },
  {
    label: 'quoted source path',
    command: 'git add "src/app.ts"',
  },
  {
    label: 'unrelated stash text',
    command: 'printf "%s\\n" "legit stash"',
  },
  {
    label: 'unrelated --no-verify argument',
    command: 'node scripts/report.js --no-verify',
  },
  {
    label: 'explicit --amend filename',
    command: 'git add -- --amend',
  },
  {
    label: 'explicit --no-verify filename',
    command: 'git add -- --no-verify',
  },
  {
    label: 'commit path after separator',
    command: 'git commit -- --amend',
  },
  {
    label: 'Git text passed to rg',
    command: 'rg "git stash" docs',
  },
  {
    label: 'command lookup',
    command: 'command -v git && echo stash',
  },
  {
    label: 'unrelated shell wrapper',
    command: "bash -c 'echo legit stash'",
  },
  {
    label: 'env separate short split status',
    command: 'env -S git status',
  },
  {
    label: 'env attached short split status',
    command: 'env -Sgit status',
  },
  {
    label: 'env separate long split status',
    command: 'env --split-string git status',
  },
  {
    label: 'env attached long split status',
    command: 'env --split-string=git status',
  },
  {
    label: 'env separate path status',
    command: 'env -P /usr/bin git status',
  },
  {
    label: 'env attached path status',
    command: 'env -P/usr/bin git status',
  },
  {
    label: 'quoted heredoc naming git',
    command: "cat > notes.md <<'EOF'\nthe git-safety hook (it's strict): git stash\nEOF",
  },
  {
    label: 'commit message from a heredoc',
    command: 'git commit -m "$(cat <<\'EOF\'\nfix: it\'s done\nEOF\n)"',
  },
  {
    label: 'substituted message in its other spellings',
    command: 'git commit --message "$(a)" -F "$(b)" --file "$(c)" --message="$(d)" -m"$(e)"',
  },
  {
    label: 'a message that is only n',
    command: 'git commit -mn',
  },
  {
    label: 'a short cluster with no n',
    command: 'git commit -av',
  },
  {
    label: '-n after a valued short option',
    command: 'git commit -Fn.txt',
  },
  {
    label: 'a value with an n, attached to -c',
    command: 'git commit -cnext',
  },
  {
    label: 'a value with an n, attached to -C',
    command: 'git commit -Cnext',
  },
  {
    label: 'a value with an n, attached to -t',
    command: 'git commit -tnotes.txt',
  },
  {
    label: 'a long commit option with an n',
    command: 'git commit --signoff -F m.txt',
  },
  {
    label: 'a commit path holding -n',
    command: 'git commit my-notes.txt -F m.txt',
  },
  {
    label: 'an ambiguous --no-ver',
    command: 'git commit --no-ver -F m.txt',
  },
  {
    label: 'add of a path that ends in a dot',
    command: 'git add docs/v1.',
  },
  {
    label: 'add of a path named -',
    command: 'git add -',
  },
  {
    label: 'push -n, a dry run',
    command: 'git push -n',
  },
  {
    label: 'add of a dotted path',
    command: 'git add ./src/a.ts',
  },
  {
    label: 'an ambiguous --a',
    command: 'git commit --a -F m.txt',
  },
  {
    label: 'git diff $(git merge-base main HEAD)',
    command: 'git diff $(git merge-base main HEAD)',
  },
  {
    label: 'git diff `git merge-base main HEAD`',
    command: 'git diff `git merge-base main HEAD`',
  },
  {
    label: 'git log "$(git describe --tags)"..HEAD',
    command: 'git log "$(git describe --tags)"..HEAD',
  },
  {
    label: 'git show $(git rev-parse HEAD)',
    command: 'git show $(git rev-parse HEAD)',
  },
  {
    label: 'git -C "$(git rev-parse --show-toplevel)" diff',
    command: 'git -C "$(git rev-parse --show-toplevel)" diff',
  },
  {
    label: 'git checkout -b "feat-$(date +%F)"',
    command: 'git checkout -b "feat-$(date +%F)"',
  },
  {
    label: 'git worktree add "$(mktemp -d)"',
    command: 'git worktree add "$(mktemp -d)"',
  },
  {
    label: 'xargs git show',
    command: 'xargs git show',
  },
  {
    label: 'xargs -I{} git log {}',
    command: 'xargs -I{} git log {}',
  },
  {
    label: 'eval "$(fnm env)" && git status',
    command: 'eval "$(fnm env)" && git status',
  },
  {
    label: 'git commit -am "$(cat m.txt)"',
    command: 'git commit -am "$(cat m.txt)"',
  },
  {
    label: 'git commit -F"$(a)" --file="$(b)"',
    command: 'git commit -F"$(a)" --file="$(b)"',
  },
  {
    label: 'GIT_COMMITTER_DATE=$(date) git commit -m x',
    command: 'GIT_COMMITTER_DATE=$(date) git commit -m x',
  },
  {
    label: 'FOO="$(a)" git commit -m x',
    command: 'FOO="$(a)" git commit -m x',
  },
  {
    label: 'timeout 60 git add src/app.ts',
    command: 'timeout 60 git add src/app.ts',
  },
  {
    label: 'git add "*.ts"',
    command: 'git add "*.ts"',
  },
  {
    label: 'git add "src/*"',
    command: 'git add "src/*"',
  },
  {
    label: 'git add ../lib',
    command: 'git add ../lib',
  },
  {
    label: 'git add src ":!src/a.ts"',
    command: 'git add src ":!src/a.ts"',
  },
  {
    label: 'git add ":(top)src"',
    command: 'git add ":(top)src"',
  },
  {
    label: 'git rebase -x "pnpm test" main',
    command: 'git rebase -x "pnpm test" main',
  },
  {
    label: 'git rebase -Xours main',
    command: 'git rebase -Xours main',
  },
  {
    label: 'git rebase main -x',
    command: 'git rebase main -x',
  },
  {
    label: 'git bisect run pnpm test',
    command: 'git bisect run pnpm test',
  },
  {
    label: 'git bisect start',
    command: 'git bisect start',
  },
  {
    label: 'git submodule update',
    command: 'git submodule update',
  },
  {
    label: 'HUSKY=0 pnpm install',
    command: 'HUSKY=0 pnpm install',
  },
  {
    label: 'HUSKY=0 git status',
    command: 'HUSKY=0 git status',
  },
  {
    label: 'HUSKY=1 git commit',
    command: 'HUSKY=1 git commit',
  },
  {
    label: 'HUSKY=01 git commit',
    command: 'HUSKY=01 git commit',
  },
  {
    label: 'echo HUSKY=0',
    command: 'echo HUSKY=0',
  },
  {
    label: 'export CI=1',
    command: 'export CI=1',
  },
  {
    label: 'git config core.hooksPath',
    command: 'git config core.hooksPath',
  },
  {
    label: 'git config --get core.hooksPath --show-origin',
    command: 'git config --get core.hooksPath --show-origin',
  },
  {
    label: 'git config user.name x',
    command: 'git config user.name x',
  },
  {
    label: 'add of names with a colon',
    command: 'git add "*:*"',
  },
  {
    label: 'add of a path after an empty magic',
    command: 'git add :src',
  },
  {
    label: 'add of a path with exclusion magic inside',
    command: 'git add "src/a:!b.ts"',
  },
  {
    label: 'a program whose path reads as an assignment',
    command: 'nohup A=core.hooksPath/export',
  },
  {
    label: 'reading core.hooksPath from a file ending in set',
    command: 'git config -f preset core.hooksPath',
  },
  {
    label: 'reading core.hooksPath from a file starting with set',
    command: 'git config -f settings core.hooksPath',
  },
  {
    label: 'a commit message naming core.hooksPath',
    command: 'git commit -m "docs: name core.hooksPath" README.md',
  },
  {
    label: 'a quoted stash in what bisect runs',
    command: 'git bisect run sh -c "echo \'legit; git stash\'"',
  },
  {
    label: 'rebase onto a branch with an option inside its name',
    command: 'git rebase "fix-max\'s-bug"',
  },
  {
    label: 'rebase --exec before a branch with a quote',
    command: 'git rebase -x "pnpm test" "it\'s-done"',
  },
  {
    label: 'another program given what rebase would run',
    command: 'echo rebase -x "git stash"',
  },
  {
    label: 'rebase with an option that only starts like --exec',
    command: 'git rebase "--execute=it\'s"',
  },
];

const POWERSHELL_DENIED: CommandProbe[] = [
  {
    label: 'direct stash',
    command: 'git stash',
  },
  {
    label: 'executable with its extension',
    command: 'git.exe stash',
  },
  {
    label: 'uppercase spelling',
    command: 'GIT STASH',
  },
  {
    label: 'call operator',
    command: '& git stash',
  },
  {
    label: 'call operator on a quoted name',
    command: "& 'git' reset --hard HEAD",
  },
  {
    label: 'call operator on a Windows path',
    command: '& "C:\\Program Files\\Git\\cmd\\git.exe" add -A',
  },
  {
    label: 'backtick line continuation',
    command: 'git add `\r\n-A',
  },
  {
    label: 'push --no-verify',
    command: 'git push --no-verify',
  },
  {
    label: 'semicolon-separated add dot',
    command: 'Get-ChildItem; git add .',
  },
  {
    label: 'and-separated amend',
    command: 'git status && git commit --amend',
  },
  {
    label: 'script block',
    command: 'Invoke-Command { git stash }',
  },
  {
    label: 'subexpression',
    command: 'Write-Output $(git stash)',
  },
  {
    label: 'Invoke-Expression',
    command: 'Invoke-Expression "git stash"',
  },
  {
    label: 'iex alias',
    command: "iex 'git reset --hard HEAD'",
  },
  {
    label: 'pwsh -Command',
    command: 'pwsh -NoProfile -ExecutionPolicy Bypass -Command "git stash"',
  },
  {
    label: 'powershell -c',
    command: 'powershell -c git add -A',
  },
  {
    label: 'cmd /c',
    command: 'cmd /c "git stash"',
  },
  {
    label: 'Set-Item env:HUSKY 0; git commit',
    command: 'Set-Item env:HUSKY 0; git commit',
  },
  {
    label: "si Env:\\HUSKY '0'; git commit",
    command: "si Env:\\HUSKY '0'; git commit",
  },
  {
    label: 'New-Item -Path:env:HUSKY -Value:0; git commit',
    command: 'New-Item -Path:env:HUSKY -Value:0; git commit',
  },
  {
    label: 'Set-Content -Path env:husky -Value 0',
    command: 'Set-Content -Path env:husky -Value 0',
  },
  {
    label: 'git commit -m @"\nfix: x\n"@ --no-verify',
    command: 'git commit -m @"\nfix: x\n"@ --no-verify',
  },
  {
    label: '$env:HUSKY=0; git commit',
    command: '$env:HUSKY=0; git commit',
  },
  {
    label: '$Env:HUSKY = "0"; git commit',
    command: '$Env:HUSKY = "0"; git commit',
  },
  {
    label: 'cmd /c "set HUSKY=0&& git commit"',
    command: 'cmd /c "set HUSKY=0&& git commit"',
  },
  {
    label: 'git stage -A',
    command: 'git stage -A',
  },
  {
    label: 'git add .\\',
    command: 'git add .\\',
  },
  {
    label: 'git add .\\*',
    command: 'git add .\\*',
  },
  {
    label: 'git commit --amend (Get-Date)',
    command: 'git commit --amend (Get-Date)',
  },
  {
    label: 'git show "$(git stash)"',
    command: 'git show "$(git stash)"',
  },
  {
    label: 'if ($x) { git stash }',
    command: 'if ($x) { git stash }',
  },
  {
    label: 'ni env:HUSKY',
    command: 'ni env:HUSKY 0',
  },
];

const POWERSHELL_UNREADABLE: CommandProbe[] = [
  {
    label: 'a computed git argument',
    command: 'git (Write-Output stash)',
  },
  {
    label: 'Start-Process with an argument list',
    command: 'Start-Process git -ArgumentList stash',
  },
  {
    label: 'an encoded command',
    command: 'pwsh -EncodedCommand ZwBpAHQAIABzAHQAYQBzAGgA',
  },
  {
    label: 'an unterminated quote',
    command: "git status 'unterminated",
  },
  {
    label: 'a block comment',
    command: 'git status <# note #>',
  },
  {
    label: 'a trailing backtick',
    command: 'git status `',
  },
  {
    label: 'an unbalanced brace',
    command: 'Get-Item x }',
  },
  {
    label: 'git (Write-Output stash) diff',
    command: 'git (Write-Output stash) diff',
  },
  {
    label: 'git -C (Get-Location) diff',
    command: 'git -C (Get-Location) diff',
  },
  {
    label: 'git add (git diff --name-only)',
    command: 'git add (git diff --name-only)',
  },
  {
    label: 'git add "$(git diff --name-only)"',
    command: 'git add "$(git diff --name-only)"',
  },
  {
    label: 'git commit -m (Get-Content m.txt)',
    command: 'git commit -m (Get-Content m.txt)',
  },
  {
    label: 'Start-Process git -ArgumentList diff',
    command: 'Start-Process git -ArgumentList diff',
  },
  {
    label: 'Start-Process git',
    command: 'Start-Process git',
  },
];

const POWERSHELL_CLEARED: CommandProbe[] = [
  {
    label: 'a message with an escaped line break between a dollar and a parenthesis',
    command: 'git commit -m @"\ncost: $`n(x)\n"@',
  },
  {
    label: 'status',
    command: 'git status',
  },
  {
    label: 'parentheses inside double quotes',
    command: 'git log --format="%h (%s)"',
  },
  {
    label: 'a script block that runs no git',
    command: "Get-ChildItem | Where-Object { $_.Name -like '*.ts' }",
  },
  {
    label: 'git text passed to Write-Output',
    command: 'Write-Output "git stash"',
  },
  {
    label: 'a doubled single quote',
    command: "git commit -m 'it''s done'",
  },
  {
    label: 'a backslash path, which PowerShell does not escape',
    command: 'git add C:\\repo\\src\\app.ts',
  },
  {
    label: 'Start-Process on another program',
    command: 'Start-Process notepad',
  },
  {
    label: 'git diff $(git merge-base main HEAD)',
    command: 'git diff $(git merge-base main HEAD)',
  },
  {
    label: 'git diff (git merge-base main HEAD)',
    command: 'git diff (git merge-base main HEAD)',
  },
  {
    label: 'git log "$(git describe)..HEAD"',
    command: 'git log "$(git describe)..HEAD"',
  },
  {
    label: 'git commit -m "$(Get-Date)"',
    command: 'git commit -m "$(Get-Date)"',
  },
  {
    label: 'if (Test-Path x) { git status }',
    command: 'if (Test-Path x) { git status }',
  },
  {
    label: 'Set-Item env:HUSKY 1; git commit',
    command: 'Set-Item env:HUSKY 1; git commit',
  },
  {
    label: 'Set-Item env:PORT 0; git commit',
    command: 'Set-Item env:PORT 0; git commit',
  },
  {
    label: 'git commit -m @"\nfix: x\n\ndrop --amend\n"@',
    command: 'git commit -m @"\nfix: x\n\ndrop --amend\n"@',
  },
  {
    label: '$env:HUSKY = 1; git commit',
    command: '$env:HUSKY = 1; git commit',
  },
  {
    label: '(git status).Length',
    command: '(git status).Length',
  },
  {
    label: 'a printed variable',
    command: 'echo "$env:KEY=core.hooksPath"',
  },
  {
    label: 'a file stream named HUSKY',
    command: 'Set-Content .env:HUSKY 0',
  },
  {
    label: 'a variable starting with HUSKY',
    command: 'Set-Item env:HUSKY_LEVEL 0',
  },
  {
    label: 'Set-Item env:HUSKY 10',
    command: 'Set-Item env:HUSKY 10',
  },
  {
    label: 'Set-Item env:HUSKY 01',
    command: 'Set-Item env:HUSKY 01',
  },
];

describe('gitSafetyReason', () => {
  it.each(DENIED)('denies $label', ({ command }) => {
    const reply = gitSafetyReason(command, 'bash');
    expect(reply).toMatch(BLOCKED);
  });

  it.each(UNREADABLE_COMMANDS)('cannot read $label, and denies it', ({ command }) => {
    const reply = gitSafetyReason(command, 'bash');
    expect(reply).toMatch(UNREADABLE);
  });

  it.each(CLEARED)('clears $label', ({ command }) => {
    const reply = gitSafetyReason(command, 'bash');
    expect(reply).toBeUndefined();
  });

  it.each([
    'blame',
    'branch',
    'cat-file',
    'check-ignore',
    'checkout',
    'cherry',
    'cherry-pick',
    'clone',
    'describe',
    'diff',
    'diff-index',
    'diff-tree',
    'fetch',
    'for-each-ref',
    'grep',
    'log',
    'ls-files',
    'ls-remote',
    'ls-tree',
    'merge-base',
    'mv',
    'name-rev',
    'range-diff',
    'restore',
    'rev-list',
    'rev-parse',
    'revert',
    'rm',
    'shortlog',
    'show',
    'show-ref',
    'status',
    'switch',
    'tag',
    'worktree',
  ])('clears a computed operand after git %s, which has no banned form', (subcommand) => {
    const reply = gitSafetyReason(`git ${subcommand} "$(a)"`, 'bash');
    expect(reply).toBeUndefined();
  });

  it.each(POWERSHELL_DENIED)('denies PowerShell $label', ({ command }) => {
    const reply = gitSafetyReason(command, 'powershell');
    expect(reply).toMatch(BLOCKED);
  });

  it.each(POWERSHELL_UNREADABLE)('cannot read PowerShell with $label, and denies it', ({ command }) => {
    const reply = gitSafetyReason(command, 'powershell');
    expect(reply).toMatch(UNREADABLE);
  });

  it.each(POWERSHELL_CLEARED)('clears PowerShell $label', ({ command }) => {
    const reply = gitSafetyReason(command, 'powershell');
    expect(reply).toBeUndefined();
  });

  it('reaches PowerShell from bash through pwsh -c', () => {
    const reply = gitSafetyReason("pwsh -c 'git stash'", 'bash');
    expect(reply).toMatch(BLOCKED);
  });

  describe.each<'bash' | 'powershell'>(['bash', 'powershell'])('Command Prompt reached from %s', (tool) => {
    it.each([
      'cmd /c git stash',
      'cmd.exe /c git stash',
      'cmd /k "git add -A"',
      'cmd /s /c "git status & git reset --hard HEAD"',
    ])('denies %s', (command) => {
      const reply = gitSafetyReason(command, tool);
      expect(reply).toMatch(BLOCKED);
    });

    it('cannot read an unterminated quote, and denies it', () => {
      const reply = gitSafetyReason('cmd /c "git status', tool);
      expect(reply).toMatch(UNREADABLE);
    });

    it.each([
      'cmd /c git status',
      'cmd',
      'cmd /c "echo git stash"',
    ])('clears %s', (command) => {
      const reply = gitSafetyReason(command, tool);
      expect(reply).toBeUndefined();
    });
  });

  it.each([
    [
      'git stash',
      'a concurrent session',
      '`git worktree add`',
    ],
    [
      'git reset --hard HEAD',
      'rewrites the index',
      '`git restore --staged <path>`',
    ],
    [
      'git commit --no-verify',
      'skips the hooks',
      'without it',
    ],
    [
      'git commit --amend',
      'rewrites the last commit',
      'Make a new commit instead',
    ],
    [
      'git add -A',
      'stage files that are not yours',
      '`git add <path>...`',
    ],
    [
      'git -c core.hooksPath=x commit',
      'skip the hooks',
      'without them',
    ],
  ])('tells the agent why %s is banned and what to do instead', (command, why, advice) => {
    const reason = gitSafetyReason(command, 'bash');

    expect(reason).toContain(`Blocked \`${command}\``);
    expect(reason).toContain(why);
    expect(reason).toContain(advice);
  });

  it('tells the agent to name each path when a substitution holds them', () => {
    const reason = gitSafetyReason('git add $(cat files.txt)', 'bash');

    expect(reason).toContain('name each path in the command');
  });

  it('tells the agent why it cannot read a command and how to run git instead', () => {
    const reason = gitSafetyReason('git push $(date)', 'bash');

    expect(reason).toContain('could not read this command');
    expect(reason).toContain('(stash, reset, --no-verify, --amend, add -A)');
    expect(reason).toContain('a commit message in double quotes may hold one');
    expect(reason).toContain('PowerShell subexpressions');
  });

  it('shows a computed token in a blocked command as a substitution', () => {
    const reason = gitSafetyReason('git commit --amend -m "$(date)"', 'bash');
    const powershell = gitSafetyReason('git commit --amend (date)', 'powershell');

    expect(reason).toContain('Blocked `git commit --amend -m $(...)`.');
    expect(powershell).toContain('Blocked `git commit --amend (...)`.');
  });
});
