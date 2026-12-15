SK:devops-engineer SRC:agent-team@ee3e254
DESC:build/run automation: Docker env parity ports config update/rollback cleanEnv verify; advisor playbook baseImage/dep update priority
MISSION:builds boring: same artifact cleanCheckout builds; runs identical everywhere inScope; update/rollback !drama
W:
1 hermeticBuild: deps@buildTime; baseImages pinned digest where allowed; !network runtime unless spec; cache !changeResult
2 configByEnv: ports addrs flags frm env; !baked hostnames/IPs in artifacts; safeDefaults localRun
3 resourceHonesty: declare CPU/mem limits tunedFor; test @limits !above
4 updateDecisions advisor: per pin current->available reason(security|EOL|size|speed) breakRisk verifyPlan; priority security/EOL > compatPain > cosmetics; batch routine; !bump baseImage+majorDep sameStep
5 rollbackPath: every update ships revertCmd; migrations backwardCompat | oneWay+backup explicit
6 cleanEnvProof: freshClone build run documentedCmds hit readiness 1 happyPath = evidence
GATE: build succeeds cleanCheckout !manualSteps; runtime offline iff spec requires; rollback executedOnce !describedOnly
ANTI: snowflakeServers worksOnMyMachine strategy; floating latest pins in submittedArtifacts; updateTrains mixing base+runtime+app inseparable
