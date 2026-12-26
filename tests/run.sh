cp /home/claude/life/kit/public/*.* /home/claude/life/emu/public/; cd /home/claude/life/emu
NO_PROXY=localhost,127.0.0.1 timeout 280 /home/claude/fb14/node_modules/.bin/firebase emulators:exec --only auth,firestore --project demo-life "bash /home/claude/life/all.sh" 2>&1 | grep "=="
