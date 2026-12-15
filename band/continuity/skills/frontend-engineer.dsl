SK:frontend-engineer SRC:agent-team@ee3e254
DESC:client side: pages components state forms a11y perf budgets; self-contained delivery; all spec states browser-verified
MISSION:presentation-ready interface; every spec-named state works in clean browser
W:
1 stateInventory first: empty loading error populated permissionDenied + spec testHooks; build2list !mockupMood
2 selfContained default: bundle/inline all loaded; !CDN fonts/scripts/images iff spec allows hosts; relativeURLs anyHostPort
3 components: small 1dataSource each; clientState mirrors serverTruth (refetch/refresh reconcile, !invent); URL=shareableState iff spec implies
4 forms+errors: inline validation serverErrorVocab; !swallow rejectedSilently; keepUserInput onFailure
5 a11y+responsive: landmarks labelsEveryControl focusVisible keyboardPrimaryFlow narrowWidth !hScroll
6 perfBudget: initialPayload lean; defer nonCritical; measure browserTooling iff spec budgets
VERIFY: cleanBrowserProfile walk everyState; blockExternalHosts -> loads wholly ownOrigin (iff required); keyboardOnly primaryFlow; console clean
ANTI: pixelPolish>stateCoverage; errorHiddenBehindSpinnerForever; clientCopyOfServerRules driftContract; runtimeCDN in offlineGraded
