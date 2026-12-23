-- Number every display equation that is not already a LaTeX environment.
function Math(el)
  if el.mathtype ~= "DisplayMath" then return nil end
  local t = el.text:gsub("^%s+", ""):gsub("%s+$", "")
  if t:match("^\\begin{equation%*?}") then
    return pandoc.RawInline("latex", t)
  end
  -- One number per display block, which is also how the site counts.
  t = t:gsub("\\(%a+){align%*?}", "\\%1{aligned}")
  t = t:gsub("\\(%a+){gather%*?}", "\\%1{gathered}")
  if t:match("\\\\") and not t:match("\\begin") then
    t = "\\begin{gathered}\n" .. t .. "\n\\end{gathered}"
  end
  return pandoc.RawInline("latex", "\\begin{equation}\n" .. t .. "\n\\end{equation}")
end

-- References inside the book show the section and page they point to.
function Link(el)
  local id = el.target:match("^#(.+)$")
  if not id then return nil end
  local out = { pandoc.RawInline("latex", "\\hyperref[" .. id .. "]{") }
  for _, inline in ipairs(el.content) do out[#out + 1] = inline end
  out[#out + 1] = pandoc.RawInline("latex",
    "} (\\S\\ref{" .. id .. "}, p.~\\pageref{" .. id .. "})")
  return out
end
