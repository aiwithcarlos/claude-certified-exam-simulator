# Claude Certified Architect – Foundations

## CCAR-F Exam Questions

### Questions:

#### Question 1: [Domain name]
A data migration script mishandles rows where a nullable email column is null and rows where it is an empty string; the two cases must map to different outputs. Over three iterations the developer has described the desired behavior in increasingly careful prose, and each attempt handled one case correctly and the other wrongly. The developer knows exactly what output each input should produce.

| Letter | Option |
|--------|--------|
| A | Describe the null and empty-string rules in more precise prose and ask Claude to restate them before coding. |
| B | Provide two or three concrete input rows alongside the exact output expected for each, covering both cases. |
| C | Ask Claude to interview the developer about migration edge cases before attempting another implementation. |
| D | Report the null bug together with four unrelated formatting complaints in one detailed consolidated message. |

#### Question 2: [Domain name]
A data migration script mishandles rows where a nullable email column is null and rows where it is an empty string; the two cases must map to different outputs. Over three iterations the developer has described the desired behavior in increasingly careful prose, and each attempt handled one case correctly and the other wrongly. The developer knows exactly what output each input should produce.

| Letter | Option |
|--------|--------|
| A | Describe the null and empty-string rules in more precise prose and ask Claude to restate them before coding. |
| B | Provide two or three concrete input rows alongside the exact output expected for each, covering both cases. |
| C | Ask Claude to interview the developer about migration edge cases before attempting another implementation. |
| D | Report the null bug together with four unrelated formatting complaints in one detailed consolidated message. |

...[more questions]


[then at the end of the PDF FIle]

### Correct answers:

#### Question 1: B
##### Explanation:
B is correct because concrete input/output pairs are the most effective way to pin down a transformation that prose has already failed to convey three times, and the developer already knows the expected outputs. A repeats the approach that has not worked; a restatement confirms the model's reading of the prose, not that the prose is unambiguous. C is the right pattern when the developer has not yet thought through the edge cases, but here the behavior is already decided and an interview just defers the fix. D bundles independent formatting complaints with an interacting bug, which dilutes attention; unrelated issues are better handled sequentially.

...[more answers]
